import { Queue } from 'bullmq';

import type { FileMails, RefNotification } from './notifications.js';

export const NOM_FILE = 'mails';

/** Six essais espacés de 30 s, 1 min, 2 min, 4 min, 8 min : un serveur SMTP en panne a le temps de revenir. */
export const OPTIONS_ENVOI = {
  attempts: 6,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: 1_000,
  removeOnFail: 5_000,
} as const;

export interface OptionsRedis {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls?: object;
}

/** redis://utilisateur:motdepasse@hote:6379/0 → options de connexion de BullMQ. */
export function connexionRedis(adresse: string): OptionsRedis {
  const url = new URL(adresse);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === 'rediss:' ? {} : undefined,
  };
}

/**
 * File BullMQ côté API. `enableOfflineQueue: false` : si Redis est injoignable,
 * l'ajout échoue tout de suite au lieu de bloquer la réponse HTTP.
 */
export function creerFileMails(adresse: string): FileMails & { fermer(): Promise<void> } {
  const file = new Queue<RefNotification>(NOM_FILE, {
    connection: { ...connexionRedis(adresse), enableOfflineQueue: false },
    defaultJobOptions: OPTIONS_ENVOI,
  });
  return {
    // jobId = identifiant de la notification : un même e-mail n'entre qu'une fois dans la file.
    ajouter: async (ref) => {
      await file.add('envoyer', ref, { jobId: ref.id });
    },
    fermer: () => file.close(),
  };
}
