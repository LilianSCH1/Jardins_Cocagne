import type { Transaction } from '../contexte.js';
import type { Message } from './modeles.js';

/** Notification à envoyer, désignée par son jardin (RLS) et son identifiant. */
export interface RefNotification {
  readonly jardinId: string;
  readonly id: string;
}

/**
 * File d'envoi. L'API ne fait qu'y déposer des références : l'envoi SMTP, les
 * relances et l'enregistrement du résultat sont faits par le travailleur
 * (`npm run travailleur`), hors de la requête HTTP.
 */
export interface FileMails {
  ajouter(ref: RefNotification): Promise<void>;
}

/** Sans Redis : les notifications restent « en_attente » et partiront au prochain démarrage du travailleur. */
export const fileInactive: FileMails = { ajouter: () => Promise.resolve() };

/**
 * Écrit l'e-mail dans la table `notifications`, dans la transaction de l'action
 * qui le déclenche. Rien n'est écrit si l'adhérent n'a pas d'adresse.
 */
export async function preparerMail(
  tx: Transaction,
  p: {
    jardinId: string;
    adherentId: string;
    destinataire: string | null;
    message: Message;
  },
): Promise<RefNotification | null> {
  if (!p.destinataire) return null;
  const { id } = await tx.notification.create({
    data: {
      jardinId: p.jardinId,
      adherentId: p.adherentId,
      destinataire: p.destinataire,
      sujet: p.message.sujet,
      corps: p.message.corps,
    },
    select: { id: true },
  });
  return { jardinId: p.jardinId, id };
}
