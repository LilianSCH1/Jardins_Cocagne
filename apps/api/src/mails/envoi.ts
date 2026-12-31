import type { PrismaClient } from '@prisma/client';
import type { Logger } from 'pino';

import { dansJardin } from '../contexte.js';
import type { FileMails, RefNotification } from './notifications.js';

/** Ce que le travailleur sait faire d'un e-mail : l'envoyer (SMTP en production). */
export interface Expediteur {
  envoyer(mail: { a: string; sujet: string; texte: string }): Promise<void>;
}

export type IssueEnvoi = 'envoyee' | 'deja_envoyee' | 'introuvable';

/**
 * Envoie une notification et enregistre le résultat. En cas d'échec, l'erreur
 * est notée puis relancée pour que BullMQ réessaie ; à la dernière tentative,
 * la notification passe en « echec » pour que l'équipe la voie.
 */
export async function traiterNotification(
  prisma: PrismaClient,
  ref: RefNotification,
  expediteur: Expediteur,
  options: { derniereTentative: boolean },
): Promise<IssueEnvoi> {
  const notification = await dansJardin(prisma, ref.jardinId, (tx) =>
    tx.notification.findFirst({ where: { jardinId: ref.jardinId, id: ref.id } }),
  );
  if (!notification) return 'introuvable';
  // Une relance après un envoi réussi ne doit pas doubler l'e-mail.
  if (notification.statut === 'envoyee') return 'deja_envoyee';

  try {
    await expediteur.envoyer({
      a: notification.destinataire,
      sujet: notification.sujet,
      texte: notification.corps,
    });
  } catch (erreur) {
    await dansJardin(prisma, ref.jardinId, (tx) =>
      tx.notification.update({
        where: { id: ref.id },
        data: {
          tentatives: { increment: 1 },
          erreur: erreur instanceof Error ? erreur.message.slice(0, 500) : String(erreur),
          ...(options.derniereTentative ? { statut: 'echec' } : {}),
        },
      }),
    );
    throw erreur;
  }

  await dansJardin(prisma, ref.jardinId, (tx) =>
    tx.notification.update({
      where: { id: ref.id },
      data: {
        statut: 'envoyee',
        envoyeeLe: new Date(),
        tentatives: { increment: 1 },
        erreur: null,
      },
    }),
  );
  return 'envoyee';
}

/**
 * Confie les notifications à la file après la validation de la transaction.
 * N'échoue jamais : si Redis est injoignable, la notification reste en base et
 * le travailleur la reprendra lors de son prochain passage.
 */
export function confierAuxMails(
  file: FileMails,
  refs: readonly (RefNotification | null)[],
  journal?: Logger,
): void {
  for (const ref of refs) {
    if (!ref) continue;
    file.ajouter(ref).catch((erreur: unknown) => {
      journal?.warn({ err: erreur, notification: ref.id }, 'E-mail laissé en attente');
    });
  }
}

/** Notifications restées en attente (Redis absent, API arrêtée…) depuis plus d'une minute. */
export async function notificationsEnRetard(prisma: PrismaClient): Promise<RefNotification[]> {
  const avant = new Date(Date.now() - 60_000);
  const jardins = await prisma.jardin.findMany({ select: { id: true } });
  const refs: RefNotification[] = [];
  for (const { id: jardinId } of jardins) {
    const enAttente = await dansJardin(prisma, jardinId, (tx) =>
      tx.notification.findMany({
        where: { jardinId, statut: 'en_attente', creeLe: { lt: avant } },
        select: { id: true },
        take: 500,
      }),
    );
    refs.push(...enAttente.map(({ id }) => ({ jardinId, id })));
  }
  return refs;
}
