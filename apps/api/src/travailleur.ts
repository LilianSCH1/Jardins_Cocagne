import { PrismaClient } from '@prisma/client';
import { Queue, Worker } from 'bullmq';
import nodemailer from 'nodemailer';
import { z } from 'zod';

import { verifierCompteBase } from './contexte.js';
import { creerJournal } from './journal.js';
import { type Expediteur, notificationsEnRetard, traiterNotification } from './mails/envoi.js';
import { connexionRedis, NOM_FILE, OPTIONS_ENVOI } from './mails/file.js';
import type { RefNotification } from './mails/notifications.js';

/**
 * Travailleur des e-mails : lit la file BullMQ, envoie par SMTP et enregistre le
 * résultat. Il tourne à part de l'API (`npm run travailleur`), pour qu'un serveur
 * SMTP lent ne ralentisse aucune page.
 */
const config = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    /** En développement : Mailpit (docker compose), interface sur http://localhost:8025. */
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).default('smtp://localhost:1025'),
    MAIL_EXPEDITEUR: z.string().default('Jardins de Cocagne <ne-pas-repondre@cocagne.local>'),
    NIVEAU_LOG: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  })
  .parse(process.env);

const journal = creerJournal({
  niveau: config.NIVEAU_LOG,
  lisible: config.NODE_ENV === 'development',
});
const prisma = new PrismaClient({ datasourceUrl: config.DATABASE_URL });
await prisma.$connect();
await verifierCompteBase(prisma);

const transport = nodemailer.createTransport(config.SMTP_URL);
const expediteur: Expediteur = {
  envoyer: async ({ a, sujet, texte }) => {
    await transport.sendMail({ from: config.MAIL_EXPEDITEUR, to: a, subject: sujet, text: texte });
  },
};

const connexion = connexionRedis(config.REDIS_URL);
const file = new Queue<RefNotification>(NOM_FILE, {
  connection: connexion,
  defaultJobOptions: OPTIONS_ENVOI,
});
const travailleur = new Worker<RefNotification>(
  NOM_FILE,
  async (job) => {
    const issue = await traiterNotification(prisma, job.data, expediteur, {
      derniereTentative: job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
    });
    journal.info({ notification: job.data.id, issue }, 'E-mail traité');
  },
  // maxRetriesPerRequest: null, exigé par BullMQ pour les connexions bloquantes du travailleur.
  { connection: { ...connexion, maxRetriesPerRequest: null }, concurrency: 5 },
);
travailleur.on('failed', (job, erreur) => {
  journal.warn({ notification: job?.data.id, err: erreur }, 'Envoi échoué, nouvel essai prévu');
});

/** Reprend les e-mails restés en base sans passer par la file (Redis arrêté, API redémarrée…). */
async function rattraper(): Promise<void> {
  const refs = await notificationsEnRetard(prisma);
  for (const ref of refs) await file.add('envoyer', ref, { jobId: ref.id });
  if (refs.length) journal.info(`${refs.length} e-mail(s) en attente remis dans la file`);
}
await rattraper();
const minuterie = setInterval(() => {
  rattraper().catch((erreur: unknown) => journal.error({ err: erreur }, 'Rattrapage impossible'));
}, 5 * 60_000);

journal.info(`Travailleur des e-mails prêt (SMTP ${new URL(config.SMTP_URL).host})`);

async function arreter(signal: string): Promise<void> {
  journal.info(`${signal} reçu, arrêt du travailleur`);
  clearInterval(minuterie);
  await travailleur.close();
  await file.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void arreter('SIGINT'));
process.on('SIGTERM', () => void arreter('SIGTERM'));
