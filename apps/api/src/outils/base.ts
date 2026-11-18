import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

import { PrismaClient } from '@prisma/client';

/**
 * Prépare une base : applique les migrations avec le compte propriétaire, puis crée
 * (ou met à jour) le compte de connexion de l'API.
 *
 *   DATABASE_URL_ADMIN  compte propriétaire des tables (migrations, jeu de données)
 *   APP_DB_PASSWORD     mot de passe du compte « cocagne_api » utilisé par l'API
 *
 * Usages :
 *   npm run db:migrer                         applique les migrations
 *   npm run db:nouvelle-migration -- <nom>    crée une migration depuis schema.prisma
 */
export const ROLE_CONNEXION_API = 'cocagne_api';

function prismaCli(urlAdmin: string, ...args: string[]): void {
  const cli = createRequire(import.meta.url).resolve('prisma/build/index.js');
  execFileSync(process.execPath, [cli, ...args], {
    env: { ...process.env, DATABASE_URL: urlAdmin },
    stdio: 'inherit',
  });
}

export async function migrer(urlAdmin: string, motDePasseApi: string): Promise<void> {
  prismaCli(urlAdmin, 'migrate', 'deploy');

  const admin = new PrismaClient({ datasourceUrl: urlAdmin });
  try {
    // CREATE ROLE n'accepte pas de paramètre : le mot de passe passe par un réglage
    // de transaction puis par format(%L), qui l'échappe.
    await admin.$transaction([
      admin.$executeRaw`SELECT set_config('cocagne.mdp_api', ${motDePasseApi}, true)`,
      admin.$executeRawUnsafe(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${ROLE_CONNEXION_API}') THEN
            CREATE ROLE ${ROLE_CONNEXION_API} LOGIN NOSUPERUSER NOBYPASSRLS IN ROLE cocagne_app;
          END IF;
          EXECUTE format('ALTER ROLE ${ROLE_CONNEXION_API} PASSWORD %L',
                         current_setting('cocagne.mdp_api'));
        END
        $$;`),
    ]);
  } finally {
    await admin.$disconnect();
  }
}

/** Adresse de connexion de l'API, déduite de l'adresse du propriétaire. */
export function urlApi(urlAdmin: string, motDePasseApi: string): string {
  const url = new URL(urlAdmin);
  url.username = ROLE_CONNEXION_API;
  url.password = motDePasseApi;
  return url.toString();
}

function lire(nom: string): string {
  const valeur = process.env[nom];
  if (!valeur) throw new Error(`${nom} manquante : voir apps/api/.env.example.`);
  return valeur;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [commande, nom] = process.argv.slice(2);
  if (commande === 'nouvelle') {
    if (!nom) throw new Error('Nom de migration manquant : npm run db:nouvelle-migration -- <nom>');
    prismaCli(lire('DATABASE_URL_ADMIN'), 'migrate', 'dev', '--create-only', '--name', nom);
  } else {
    await migrer(lire('DATABASE_URL_ADMIN'), lire('APP_DB_PASSWORD'));
    console.warn(`Base prête : migrations appliquées, compte ${ROLE_CONNEXION_API} à jour.`);
  }
}
