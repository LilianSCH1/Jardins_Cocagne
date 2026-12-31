import { PrismaClient } from '@prisma/client';
import type { RoleApi } from '@cocagne/shared';

import { creerApp } from '../src/app.js';
import { hacherMotDePasse } from '../src/auth.js';
import { dansJardin } from '../src/contexte.js';
import type { FileMails } from '../src/mails/notifications.js';

/** Mot de passe de tous les comptes de test, lu dans TEST_MOT_DE_PASSE (vérifié par vitest.config.ts). */
export const MOT_DE_PASSE = process.env['TEST_MOT_DE_PASSE']!;

/** Compte propriétaire : prépare les données, hors RLS. */
export const admin = new PrismaClient({ datasourceUrl: process.env['DATABASE_URL_ADMIN'] });
/** Compte de l'API (cocagne_api) : soumis à RLS, comme en production. */
export const prismaApi = new PrismaClient({ datasourceUrl: process.env['DATABASE_URL'] });

export function appDeTest(
  options: {
    limiteConnexions?: number;
    accesDemo?: boolean;
    mails?: FileMails;
    maintenant?: () => Date;
  } = {},
) {
  return creerApp({
    prisma: prismaApi,
    limiteConnexions: options.limiteConnexions ?? 1000,
    limiteInscriptions: 1000,
    accesDemo: options.accesDemo ?? false,
    mails: options.mails,
    maintenant: options.maintenant,
  });
}

export interface JeuDeTest {
  thaon: { id: string; adherents: string[]; depot: string };
  angers: { id: string; adherents: string[]; depot: string };
}

const empreinte = hacherMotDePasse(MOT_DE_PASSE);

/**
 * Vide la base de test puis crée Thaon et Angers, chacun avec un compte par rôle
 * (<role>@<jardin>.test) et des adhérents.
 */
export async function preparerJeu(): Promise<JeuDeTest> {
  await admin.$executeRawUnsafe('TRUNCATE jardins CASCADE');
  const jeu = {} as JeuDeTest;
  const fiches = [
    {
      slug: 'thaon',
      nom: 'Jardin de Cocagne de Thaon-les-Vosges',
      codePostal: '88150',
      ville: 'Thaon-les-Vosges',
      latitude: 48.2534,
      longitude: 6.4256,
      adherents: ['Durand', 'Lambert'],
    },
    {
      slug: 'angers',
      nom: 'Jardin de Cocagne angevin',
      codePostal: '49000',
      ville: 'Angers',
      adherents: ['Bernier'],
    },
  ] as const;

  for (const { adherents, ...fiche } of fiches) {
    const jardin = await admin.jardin.create({ data: fiche });
    const jardinId = jardin.id;
    jeu[fiche.slug] = await dansJardin(admin, jardinId, async (tx) => {
      const roles: RoleApi[] = ['direction', 'salarie', 'benevole', 'livreur', 'adherent'];
      const catalogueRoles = await tx.role.findMany();
      const roleId = new Map(catalogueRoles.map((r) => [r.nom, r.id]));
      const hash = await empreinte;
      for (const role of roles) {
        const idRole = roleId.get(role);
        if (!idRole) throw new Error(`Rôle manquant en base : ${role}`);
        const utilisateur = await tx.utilisateur.create({
          data: {
            jardinId,
            email: `${role}@${fiche.slug}.test`,
            nom: fiche.ville,
            prenom: role,
            motDePasse: hash,
          },
        });
        await tx.utilisateurRole.create({
          data: { jardinId, utilisateurId: utilisateur.id, roleId: idRole },
        });
      }
      const ids = [];
      for (const nom of adherents) {
        const a = await tx.adherent.create({
          data: { jardinId, nom, prenom: 'Test', codePostal: fiche.codePostal, ville: fiche.ville },
        });
        ids.push(a.id);
      }
      const depot = await tx.depot.create({
        data: {
          jardinId,
          nom: 'Dépôt',
          adresse: '1 rue du Test',
          codePostal: fiche.codePostal,
          ville: fiche.ville,
        },
      });
      return { id: jardinId, adherents: ids, depot: depot.id };
    });
  }
  return jeu;
}
