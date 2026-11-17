import type { Prisma, PrismaClient } from '@prisma/client';
import { schemaSlugJardin, type UtilisateurConnecte } from '@cocagne/shared';
import type { RequestHandler } from 'express';

import { ErreurApi } from './erreurs.js';

/** Jardin auquel s'adresse la requête. */
export interface JardinRequete {
  readonly id: string;
  readonly slug: string;
  readonly nom: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Fixé par `resoudreJardin`. */
    jardin?: JardinRequete;
    /** Fixé par `authentifier` quand un cookie de session valide accompagne la requête. */
    utilisateur?: UtilisateurConnecte;
  }
}

export type Transaction = Prisma.TransactionClient;

/**
 * Exécute `travail` dans une transaction limitée à un jardin.
 *
 * `app.jardin_id` est fixé pour la seule transaction (`set_config(…, true)`) : les
 * politiques RLS ne laissent alors voir et écrire que les lignes de ce jardin, même
 * si une requête oublie son filtre. Toute lecture ou écriture de données métier
 * passe par cette fonction.
 */
export function dansJardin<T>(
  prisma: PrismaClient,
  jardinId: string,
  travail: (tx: Transaction) => Promise<T>,
  delais?: { readonly maxWait?: number; readonly timeout?: number },
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.jardin_id', ${jardinId}, true)`;
    return travail(tx);
  }, delais);
}

/**
 * Refuse de démarrer si le compte de connexion échappe à RLS (superutilisateur ou
 * BYPASSRLS) : l'isolation des jardins ne tiendrait plus qu'aux filtres du code.
 */
export async function verifierCompteBase(prisma: PrismaClient): Promise<void> {
  const [compte] = await prisma.$queryRaw<
    { rolname: string; rolsuper: boolean; rolbypassrls: boolean }[]
  >`SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
  if (!compte || compte.rolsuper || compte.rolbypassrls) {
    throw new Error(
      `Le compte « ${compte?.rolname ?? '?'} » échappe à l'isolation des jardins (RLS). ` +
        "Connectez l'API avec cocagne_api (voir apps/api/.env.example).",
    );
  }
}

/** Jardin de la requête ; lève une erreur 500 si `resoudreJardin` n'a pas été monté. */
export function jardinDe(req: { jardin?: JardinRequete }): JardinRequete {
  if (!req.jardin) throw new Error('resoudreJardin doit précéder cette route.');
  return req.jardin;
}

/**
 * Détermine le jardin visé : sous-domaine (thaon.exemple.fr), sinon en-tête
 * `X-Jardin`, sinon le jardin par défaut du poste de développement.
 */
export function resoudreJardin(prisma: PrismaClient, jardinParDefaut?: string): RequestHandler {
  return async (req, _res, next) => {
    const demande = sousDomaine(req.hostname) ?? req.get('x-jardin') ?? jardinParDefaut;
    if (!demande) {
      next(new ErreurApi(400, 'jardin_absent', 'Indiquez le jardin concerné par la requête.'));
      return;
    }
    const slug = schemaSlugJardin.safeParse(demande.toLowerCase());
    const jardin = slug.success
      ? await prisma.jardin.findUnique({
          where: { slug: slug.data },
          select: { id: true, slug: true, nom: true },
        })
      : null;
    if (!jardin) {
      next(new ErreurApi(404, 'jardin_inconnu', `Aucun jardin ne porte l'adresse « ${demande} ».`));
      return;
    }
    req.jardin = jardin;
    next();
  };
}

/** Premier niveau d'un nom d'hôte à trois niveaux ou plus, hors « www » et adresses IP. */
export function sousDomaine(hote: string): string | undefined {
  const niveaux = hote.split('.');
  if (niveaux.length < 3 || /^\d+$/.test(niveaux.at(-1) ?? '')) return undefined;
  const premier = niveaux[0];
  return premier && premier !== 'www' && premier !== 'api' ? premier : undefined;
}
