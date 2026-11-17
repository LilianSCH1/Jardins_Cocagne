import { PrismaClient } from '@prisma/client';
import { pino } from 'pino';

import { creerApp } from './app.js';
import { lireConfig } from './config.js';
import { verifierCompteBase } from './contexte.js';

const config = lireConfig();
const journal = pino({
  level: config.NIVEAU_LOG,
  ...(config.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
});

const prisma = new PrismaClient({ datasourceUrl: config.DATABASE_URL });
await prisma.$connect();
await verifierCompteBase(prisma);

const serveur = creerApp({
  prisma,
  journal,
  jardinParDefaut: config.JARDIN_PAR_DEFAUT,
  cookieSecurise: config.NODE_ENV === 'production',
  limiteConnexions: config.LIMITE_CONNEXIONS,
}).listen(config.PORT, () => {
  journal.info(`API prête sur http://localhost:${config.PORT}/api/sante`);
});

async function arreter(signal: string): Promise<void> {
  journal.info(`${signal} reçu, arrêt de l'API`);
  serveur.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void arreter('SIGINT'));
process.on('SIGTERM', () => void arreter('SIGTERM'));
