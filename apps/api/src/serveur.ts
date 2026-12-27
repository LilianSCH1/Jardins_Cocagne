import { PrismaClient } from '@prisma/client';

import { creerApp } from './app.js';
import { lireConfig } from './config.js';
import { verifierCompteBase } from './contexte.js';
import { creerFileMails } from './mails/file.js';
import { creerJournal } from './journal.js';

const config = lireConfig();
const journal = creerJournal({
  niveau: config.NIVEAU_LOG,
  lisible: config.NODE_ENV === 'development',
});

const prisma = new PrismaClient({ datasourceUrl: config.DATABASE_URL });
await prisma.$connect();
await verifierCompteBase(prisma);

const mails = config.REDIS_URL ? creerFileMails(config.REDIS_URL) : undefined;
if (!mails) journal.warn('REDIS_URL absente : les e-mails attendront en base le travailleur.');

const serveur = creerApp({
  prisma,
  journal,
  jardinParDefaut: config.JARDIN_PAR_DEFAUT,
  cookieSecurise: config.NODE_ENV === 'production',
  limiteConnexions: config.LIMITE_CONNEXIONS,
  limiteInscriptions: config.LIMITE_INSCRIPTIONS,
  accesDemo: config.ACCES_DEMO,
  mails,
}).listen(config.PORT, () => {
  journal.info(`API prête sur http://localhost:${config.PORT}/api/sante`);
  if (config.ACCES_DEMO) {
    journal.warn('Accès de démonstration actif : chaque rôle est ouvert sans mot de passe.');
  }
});

async function arreter(signal: string): Promise<void> {
  journal.info(`${signal} reçu, arrêt de l'API`);
  serveur.close();
  await mails?.fermer();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void arreter('SIGINT'));
process.on('SIGTERM', () => void arreter('SIGTERM'));
