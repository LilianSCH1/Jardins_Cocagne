#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** Mot de passe local aléatoire, jamais utilisé en production. */
function motDePasseDev() {
  return randomBytes(12).toString('hex');
}

const PAR_DEFAUT = {
  POSTGRES_DB: 'cocagne',
  POSTGRES_USER: 'cocagne',
  POSTGRES_PASSWORD: motDePasseDev(),
  APP_DB_PASSWORD: motDePasseDev(),
  POSTGRES_PORT: '5432',
  SEED_MOT_DE_PASSE: motDePasseDev(),
  TEST_MOT_DE_PASSE: motDePasseDev(),
};

function lireEnv(chemin) {
  const valeurs = {};
  if (!existsSync(chemin)) return valeurs;
  for (const ligne of readFileSync(chemin, 'utf8').split(/\r?\n/)) {
    const morceau = ligne.trim();
    if (!morceau || morceau.startsWith('#')) continue;
    const separateur = morceau.indexOf('=');
    if (separateur === -1) continue;
    valeurs[morceau.slice(0, separateur).trim()] = morceau.slice(separateur + 1).trim();
  }
  return valeurs;
}

function valeur(valeurs, cle, secours) {
  const actuelle = valeurs[cle];
  return actuelle && actuelle !== 'CHANGER' && actuelle !== 'APP_DB_PASSWORD' ? actuelle : secours;
}

function preparerEnvironnement() {
  const cheminRacine = resolve(racine, '.env');
  const cheminApi = resolve(racine, 'apps/api/.env');

  const racineEnv = lireEnv(cheminRacine);
  const valeursRacine = {
    POSTGRES_DB: valeur(racineEnv, 'POSTGRES_DB', PAR_DEFAUT.POSTGRES_DB),
    POSTGRES_USER: valeur(racineEnv, 'POSTGRES_USER', PAR_DEFAUT.POSTGRES_USER),
    POSTGRES_PASSWORD: valeur(racineEnv, 'POSTGRES_PASSWORD', PAR_DEFAUT.POSTGRES_PASSWORD),
    APP_DB_PASSWORD: valeur(racineEnv, 'APP_DB_PASSWORD', PAR_DEFAUT.APP_DB_PASSWORD),
    POSTGRES_PORT: valeur(racineEnv, 'POSTGRES_PORT', PAR_DEFAUT.POSTGRES_PORT),
  };

  const contenuRacine = `# Généré par npm run setup : valeurs de développement uniquement.
POSTGRES_DB=${valeursRacine.POSTGRES_DB}
POSTGRES_USER=${valeursRacine.POSTGRES_USER}
POSTGRES_PASSWORD=${valeursRacine.POSTGRES_PASSWORD}
APP_DB_PASSWORD=${valeursRacine.APP_DB_PASSWORD}
POSTGRES_PORT=${valeursRacine.POSTGRES_PORT}
ACCES_DEMO=true
`;
  const racineIncomplet =
    !existsSync(cheminRacine) ||
    !racineEnv.POSTGRES_PASSWORD ||
    racineEnv.POSTGRES_PASSWORD === 'CHANGER' ||
    !racineEnv.APP_DB_PASSWORD;
  if (racineIncomplet) {
    writeFileSync(cheminRacine, contenuRacine);
    console.log('✓ .env créé');
  }

  const apiEnv = lireEnv(cheminApi);
  const port = valeursRacine.POSTGRES_PORT;
  const hote = `localhost:${port}`;
  const valeursApi = {
    NODE_ENV: 'development',
    PORT: '3000',
    NIVEAU_LOG: 'info',
    JARDIN_PAR_DEFAUT: 'thaon',
    ACCES_DEMO: 'true',
    DATABASE_URL_ADMIN: `postgresql://${valeursRacine.POSTGRES_USER}:${valeursRacine.POSTGRES_PASSWORD}@${hote}/${valeursRacine.POSTGRES_DB}`,
    APP_DB_PASSWORD: valeursRacine.APP_DB_PASSWORD,
    DATABASE_URL: `postgresql://cocagne_api:${valeursRacine.APP_DB_PASSWORD}@${hote}/${valeursRacine.POSTGRES_DB}`,
    REDIS_URL: 'redis://localhost:6379',
    SMTP_URL: 'smtp://localhost:1025',
    SEED_MOT_DE_PASSE: valeur(apiEnv, 'SEED_MOT_DE_PASSE', PAR_DEFAUT.SEED_MOT_DE_PASSE),
    TEST_MOT_DE_PASSE: valeur(apiEnv, 'TEST_MOT_DE_PASSE', PAR_DEFAUT.TEST_MOT_DE_PASSE),
    DATABASE_URL_TEST: `postgresql://${valeursRacine.POSTGRES_USER}:${valeursRacine.POSTGRES_PASSWORD}@${hote}/${valeursRacine.POSTGRES_DB}_test`,
  };

  const apiIncomplet =
    !existsSync(cheminApi) ||
    !apiEnv.DATABASE_URL_ADMIN?.includes(valeursRacine.POSTGRES_PASSWORD) ||
    apiEnv.DATABASE_URL_ADMIN?.includes('CHANGER') ||
    !apiEnv.DATABASE_URL?.includes(valeursRacine.APP_DB_PASSWORD) ||
    apiEnv.DATABASE_URL?.includes('APP_DB_PASSWORD');
  if (apiIncomplet) {
    mkdirSync(dirname(cheminApi), { recursive: true });
    writeFileSync(
      cheminApi,
      `${Object.entries(valeursApi)
        .map(([cle, val]) => `${cle}=${val}`)
        .join('\n')}\n`,
    );
    console.log('✓ apps/api/.env créé');
  }

  return { ...valeursRacine, seed: valeursApi.SEED_MOT_DE_PASSE };
}

function executer(commande, args, options = {}) {
  const resultat = spawnSync(commande, args, {
    cwd: racine,
    stdio: options.capture ? 'pipe' : 'inherit',
    encoding: 'utf8',
    env: process.env,
  });
  if (options.capture) return resultat;
  if (resultat.status !== 0) {
    throw new Error(`Échec de « ${commande} ${args.join(' ')} » (code ${resultat.status ?? '?'}).`);
  }
  return resultat;
}

function verifierDocker() {
  const resultat = executer('docker', ['info'], { capture: true });
  if (resultat.status !== 0) {
    throw new Error(
      'Docker doit être démarré pour lancer PostgreSQL et Redis (Docker Desktop ou docker compose).',
    );
  }
}

function attendreBase(env) {
  const limite = Date.now() + 60_000;
  while (Date.now() < limite) {
    const resultat = executer(
      'docker',
      [
        'compose',
        'exec',
        '-T',
        'base',
        'pg_isready',
        '-U',
        env.POSTGRES_USER,
        '-d',
        env.POSTGRES_DB,
      ],
      { capture: true },
    );
    if (resultat.status === 0) return;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  throw new Error('PostgreSQL ne répond pas après 60 secondes.');
}

function creerBaseDeTest(env) {
  const existe = executer(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      'base',
      'psql',
      '-U',
      env.POSTGRES_USER,
      '-d',
      env.POSTGRES_DB,
      '-tAc',
      `SELECT 1 FROM pg_database WHERE datname = '${env.POSTGRES_DB}_test'`,
    ],
    { capture: true },
  );
  if (existe.stdout.trim() === '1') return;
  executer('docker', [
    'compose',
    'exec',
    '-T',
    'base',
    'psql',
    '-U',
    env.POSTGRES_USER,
    '-d',
    env.POSTGRES_DB,
    '-c',
    `CREATE DATABASE ${env.POSTGRES_DB}_test OWNER ${env.POSTGRES_USER};`,
  ]);
  console.log(`✓ Base de test ${env.POSTGRES_DB}_test créée`);
}

function principal() {
  const env = preparerEnvironnement();
  verifierDocker();
  console.log('→ Démarrage de PostgreSQL, Redis et Mailpit…');
  executer('docker', ['compose', 'up', '-d', 'base', 'cache', 'courrier']);
  attendreBase(env);
  creerBaseDeTest(env);
  console.log('→ Application des migrations…');
  executer(npm, ['run', 'db:migrer', '--workspace', '@cocagne/api']);
  console.log('→ Chargement du jeu de données…');
  executer(npm, ['run', 'seed', '--workspace', '@cocagne/api']);
  console.log('');
  console.log('Installation prête. Lancer « npm run dev » puis ouvrir http://localhost:4200');
}

try {
  principal();
} catch (erreur) {
  console.error(
    `\nInstallation interrompue : ${erreur instanceof Error ? erreur.message : erreur}`,
  );
  process.exit(1);
}
