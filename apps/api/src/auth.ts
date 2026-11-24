import { createHash, randomBytes } from 'node:crypto';

import { Prisma, type PrismaClient } from '@prisma/client';
import {
  schemaConnexion,
  type Reponse,
  type RoleApi,
  type UtilisateurConnecte,
} from '@cocagne/shared';
import argon2 from 'argon2';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';

import { dansJardin, jardinDe } from './contexte.js';
import { emettreJetonCsrf } from './csrf.js';
import { ErreurApi, valider } from './erreurs.js';

export const NOM_COOKIE = 'cocagne_session';
const DUREE_SESSION_MS = 8 * 60 * 60 * 1000;
/** Échecs consécutifs tolérés avant verrouillage du compte. */
export const ECHECS_AVANT_VERROU = 5;
const DUREE_VERROU_MS = 15 * 60 * 1000;

export interface OptionsAuth {
  /** Cookie réservé à HTTPS (production). */
  readonly cookieSecurise: boolean;
  /** Tentatives de connexion permises par adresse IP et par quart d'heure. */
  readonly limiteConnexions: number;
}

export function hacherMotDePasse(motDePasse: string): Promise<string> {
  return argon2.hash(motDePasse, { type: argon2.argon2id });
}

/** Empreinte stockée en base : un vol de la table ne livre aucun jeton utilisable. */
function empreinte(jeton: string): string {
  return createHash('sha256').update(jeton).digest('hex');
}

/** Empreinte comparée quand l'adresse est inconnue, pour un temps de réponse identique. */
let leurre: Promise<string> | undefined;

type Tentative =
  | { readonly issue: 'reussie'; readonly utilisateur: UtilisateurConnecte; readonly jeton: string }
  | { readonly issue: 'refusee' };

/** Même réponse pour une adresse inconnue, un mauvais mot de passe ou un compte bloqué. */
const MESSAGE_REFUS = `Adresse e-mail ou mot de passe incorrect. Après ${ECHECS_AVANT_VERROU} essais, le compte est bloqué ${DUREE_VERROU_MS / 60_000} minutes.`;

/** Compare au leurre : même durée qu'une vraie vérification, résultat ignoré. */
async function verifierLeurre(motDePasse: string): Promise<void> {
  leurre ??= hacherMotDePasse(randomBytes(16).toString('hex'));
  await argon2.verify(await leurre, motDePasse);
}

/**
 * Connexion, session et contrôle des rôles.
 *
 * Après 5 échecs consécutifs, le compte est verrouillé 15 minutes ; un limiteur par
 * adresse IP freine en plus les essais répartis sur plusieurs comptes. Pour ne pas
 * révéler quelles adresses ont un compte, un refus ne dit jamais pourquoi.
 */
export function routesAuth(prisma: PrismaClient, options: OptionsAuth): Router {
  const routeur = Router();

  const limiteur = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: options.limiteConnexions,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new ErreurApi(
          429,
          'trop_de_tentatives',
          'Trop de tentatives de connexion. Réessayez dans un quart d’heure.',
        ),
      ),
  });

  routeur.get('/csrf', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const jeton = emettreJetonCsrf(res, options.cookieSecurise);
    res.json({ donnees: { jeton } });
  });

  routeur.post('/connexion', limiteur, async (req, res) => {
    const { email, motDePasse } = valider(schemaConnexion, req.body);
    const jardin = jardinDe(req);
    const maintenant = new Date();

    const tentative = await dansJardin(prisma, jardin.id, async (tx): Promise<Tentative> => {
      // Verrou de ligne jusqu'à la fin de la transaction : chaque essai voit le
      // compteur et le blocage laissés par le précédent. NOWAIT : un essai lancé
      // pendant qu'un autre est en cours sur le même compte est refusé tout de
      // suite, au lieu d'attendre en occupant une connexion à la base.
      await tx.$executeRaw`
          SELECT 1 FROM utilisateurs
          WHERE jardin_id = ${jardin.id}::uuid AND email = ${email}
          FOR UPDATE NOWAIT`;
      const compte = await tx.utilisateur.findUnique({
        where: { jardinId_email: { jardinId: jardin.id, email } },
      });
      if (!compte || (compte.verrouilleJusqua && compte.verrouilleJusqua > maintenant)) {
        await verifierLeurre(motDePasse);
        return { issue: 'refusee' };
      }

      if (!(await argon2.verify(compte.motDePasse, motDePasse))) {
        // Incrément atomique : des essais simultanés ne peuvent pas se perdre.
        const { echecsConnexion } = await tx.utilisateur.update({
          where: { id: compte.id },
          data: { echecsConnexion: { increment: 1 } },
          select: { echecsConnexion: true },
        });
        if (echecsConnexion >= ECHECS_AVANT_VERROU) {
          await tx.utilisateur.update({
            where: { id: compte.id },
            data: {
              echecsConnexion: 0,
              verrouilleJusqua: new Date(maintenant.getTime() + DUREE_VERROU_MS),
            },
          });
        }
        return { issue: 'refusee' };
      }

      await tx.utilisateur.update({
        where: { id: compte.id },
        data: { echecsConnexion: 0, verrouilleJusqua: null },
      });
      const jeton = randomBytes(32).toString('base64url');
      await tx.session.create({
        data: {
          jardinId: jardin.id,
          utilisateurId: compte.id,
          empreinte: empreinte(jeton),
          expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS),
        },
      });
      return {
        issue: 'reussie',
        jeton,
        utilisateur: {
          id: compte.id,
          email: compte.email,
          nom: compte.nom,
          prenom: compte.prenom,
          role: compte.role,
          jardin: { slug: jardin.slug, nom: jardin.nom },
        },
      };
    }).catch(async (erreur: unknown): Promise<Tentative> => {
      if (!estVerrouOccupe(erreur)) throw erreur;
      // Même durée qu'un refus ordinaire : la rapidité ne trahit pas l'existence du compte.
      await verifierLeurre(motDePasse);
      return { issue: 'refusee' };
    });

    // Les échecs sont enregistrés avant de répondre en erreur : la transaction est validée.
    if (tentative.issue === 'refusee') {
      throw new ErreurApi(401, 'identifiants_invalides', MESSAGE_REFUS);
    }

    res.cookie(NOM_COOKIE, tentative.jeton, {
      httpOnly: true,
      secure: options.cookieSecurise,
      sameSite: 'lax',
      path: '/api',
      maxAge: DUREE_SESSION_MS,
    });
    const corps: Reponse<UtilisateurConnecte> = { donnees: tentative.utilisateur };
    res.json(corps);
  });

  routeur.get('/moi', exigerConnexion, (req, res) => {
    const corps: Reponse<UtilisateurConnecte> = { donnees: req.utilisateur! };
    res.json(corps);
  });

  routeur.post('/deconnexion', async (req, res) => {
    const jeton = lireCookie(req, NOM_COOKIE);
    if (jeton) {
      const { id: jardinId } = jardinDe(req);
      await dansJardin(prisma, jardinId, (tx) =>
        tx.session.deleteMany({ where: { jardinId, empreinte: empreinte(jeton) } }),
      );
    }
    effacerCookie(res, options);
    res.status(204).end();
  });

  return routeur;
}

/**
 * Lit le cookie de session et, s'il désigne une session valide du jardin de la
 * requête, renseigne `req.utilisateur`. Ne refuse rien : voir `exigerConnexion`.
 */
export function authentifier(prisma: PrismaClient): RequestHandler {
  return async (req, _res, next) => {
    const jeton = lireCookie(req, NOM_COOKIE);
    if (!jeton) {
      next();
      return;
    }
    const jardin = jardinDe(req);
    const session = await dansJardin(prisma, jardin.id, (tx) =>
      tx.session.findFirst({
        where: { jardinId: jardin.id, empreinte: empreinte(jeton), expireLe: { gt: new Date() } },
        include: { utilisateur: true },
      }),
    );
    if (session) {
      const { utilisateur: u } = session;
      req.utilisateur = {
        id: u.id,
        email: u.email,
        nom: u.nom,
        prenom: u.prenom,
        role: u.role,
        jardin: { slug: jardin.slug, nom: jardin.nom },
      };
    }
    next();
  };
}

export const exigerConnexion: RequestHandler = (req, _res, next) => {
  next(req.utilisateur ? undefined : ErreurApi.nonConnecte());
};

/** Réserve la suite aux rôles donnés (contrôle qui fait foi, l'interface ne fait que masquer). */
export function exigerRole(...roles: readonly RoleApi[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.utilisateur) next(ErreurApi.nonConnecte());
    else next(roles.includes(req.utilisateur.role) ? undefined : ErreurApi.interdit());
  };
}

/** Erreur PostgreSQL 55P03 (lock_not_available), levée par FOR UPDATE NOWAIT. */
function estVerrouOccupe(erreur: unknown): boolean {
  return (
    erreur instanceof Prisma.PrismaClientKnownRequestError &&
    (erreur.meta?.['code'] === '55P03' || erreur.message.includes('55P03'))
  );
}

function lireCookie(req: Request, nom: string): string | undefined {
  for (const morceau of req.headers.cookie?.split(';') ?? []) {
    const [cle, ...valeur] = morceau.trim().split('=');
    if (cle === nom) return decodeURIComponent(valeur.join('='));
  }
  return undefined;
}

function effacerCookie(res: Response, options: OptionsAuth): void {
  res.clearCookie(NOM_COOKIE, {
    httpOnly: true,
    secure: options.cookieSecurise,
    sameSite: 'lax',
    path: '/api',
  });
}
