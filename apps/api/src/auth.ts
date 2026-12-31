import { createHash, randomBytes } from 'node:crypto';

import { Prisma, type PrismaClient, type Utilisateur } from '@prisma/client';
import {
  ROLES,
  schemaAccesDemo,
  schemaConnexion,
  type Reponse,
  type RoleApi,
  type RolesDemo,
  type UtilisateurConnecte,
} from '@cocagne/shared';
import argon2 from 'argon2';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';

import { dansJardin, jardinDe, type JardinRequete, type Transaction } from './contexte.js';
import { emettreJetonCsrf } from './csrf.js';
import { ErreurApi, valider } from './erreurs.js';

export const NOM_COOKIE = 'cocagne_session';
const DUREE_SESSION_MS = 8 * 60 * 60 * 1000;
/** Échecs consécutifs tolérés avant verrouillage du compte. */
export const ECHECS_AVANT_VERROU = 5;
const DUREE_VERROU_MS = 15 * 60 * 1000;

/**
 * Seuls les comptes fictifs du jeu de données (`<role>@<jardin>.test`) s'ouvrent en
 * démonstration. Le domaine .test est réservé (RFC 6761) : un vrai compte n'est
 * jamais accessible sans son mot de passe, même avec ACCES_DEMO activé.
 */
const COMPTES_DEMO = { email: { endsWith: '.test' } } as const;

export interface OptionsAuth {
  /** Cookie réservé à HTTPS (production). */
  readonly cookieSecurise: boolean;
  /** Tentatives de connexion permises par adresse IP et par quart d'heure. */
  readonly limiteConnexions: number;
  /**
   * Accès de démonstration (rendus notés) : `POST /auth/demo` ouvre, sans mot de
   * passe, une session sur un compte du rôle demandé. Désactivé par défaut ; sans
   * lui, ces routes n'existent pas.
   */
  readonly accesDemo?: boolean;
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

    const tentative = await dansJardin(
      prisma,
      jardin.id,
      async (tx): Promise<Tentative> => {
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
          include: { roles: { include: { role: true } } },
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
        return {
          issue: 'reussie',
          jeton: await creerSession(tx, compte, maintenant),
          utilisateur: decrire(compte, jardin),
        };
      },
      {
        // Les vérifications argon2 simultanées peuvent dépasser le délai par défaut de 5 s.
        timeout: 20_000,
        maxWait: 10_000,
      },
    ).catch(async (erreur: unknown): Promise<Tentative> => {
      if (!estVerrouOccupe(erreur)) throw erreur;
      // Même durée qu'un refus ordinaire : la rapidité ne trahit pas l'existence du compte.
      await verifierLeurre(motDePasse);
      return { issue: 'refusee' };
    });

    // Les échecs sont enregistrés avant de répondre en erreur : la transaction est validée.
    if (tentative.issue === 'refusee') {
      throw new ErreurApi(401, 'identifiants_invalides', MESSAGE_REFUS);
    }

    poserCookie(res, tentative.jeton, options);
    const corps: Reponse<UtilisateurConnecte> = { donnees: tentative.utilisateur };
    res.json(corps);
  });

  if (options.accesDemo) {
    routeur.get('/demo', async (req, res) => {
      const { id: jardinId } = jardinDe(req);
      const liens = await dansJardin(prisma, jardinId, (tx) =>
        tx.utilisateurRole.findMany({
          where: { jardinId, utilisateur: COMPTES_DEMO },
          select: { role: { select: { nom: true } } },
        }),
      );
      const presents = new Set(liens.map((l) => l.role.nom));
      const corps: Reponse<RolesDemo> = {
        donnees: { roles: ROLES.filter((r) => presents.has(r)) },
      };
      res.json(corps);
    });

    routeur.post('/demo', async (req, res) => {
      const { role } = valider(schemaAccesDemo, req.body);
      const jardin = jardinDe(req);
      const ouverte = await dansJardin(prisma, jardin.id, async (tx) => {
        const compte = await tx.utilisateur.findFirst({
          where: {
            jardinId: jardin.id,
            ...COMPTES_DEMO,
            roles: { some: { role: { nom: role } } },
          },
          include: { roles: { include: { role: true } } },
          orderBy: { email: 'asc' },
        });
        if (!compte) return undefined;
        return {
          jeton: await creerSession(tx, compte, new Date()),
          utilisateur: decrire(compte, jardin),
        };
      });
      if (!ouverte) throw ErreurApi.introuvable(`Aucun compte « ${role} » dans ce jardin.`);

      poserCookie(res, ouverte.jeton, options);
      const corps: Reponse<UtilisateurConnecte> = { donnees: ouverte.utilisateur };
      res.json(corps);
    });
  }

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
        include: { utilisateur: { include: { roles: { include: { role: true } } } } },
      }),
    );
    if (session) req.utilisateur = decrire(session.utilisateur, jardin);
    next();
  };
}

/** Crée une session pour ce compte et renvoie le jeton du cookie (seule son empreinte est stockée). */
async function creerSession(
  tx: Transaction,
  compte: Utilisateur,
  maintenant: Date,
): Promise<string> {
  const jeton = randomBytes(32).toString('base64url');
  await tx.session.create({
    data: {
      jardinId: compte.jardinId,
      utilisateurId: compte.id,
      empreinte: empreinte(jeton),
      expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS),
    },
  });
  return jeton;
}

type CompteAvecRoles = Utilisateur & { roles: { role: { nom: string } }[] };

function decrire(compte: CompteAvecRoles, jardin: JardinRequete): UtilisateurConnecte {
  const noms = new Set(compte.roles.map((lien) => lien.role.nom));
  // Ordre de préséance aligné sur ROLES (direction > salarie > benevole > livreur > adherent).
  const roles = ROLES.filter((r) => noms.has(r));
  return {
    id: compte.id,
    email: compte.email,
    nom: compte.nom,
    prenom: compte.prenom,
    role: roles[0] ?? 'adherent',
    roles,
    jardin: { slug: jardin.slug, nom: jardin.nom },
  };
}

function poserCookie(res: Response, jeton: string, options: OptionsAuth): void {
  res.cookie(NOM_COOKIE, jeton, {
    httpOnly: true,
    secure: options.cookieSecurise,
    sameSite: 'lax',
    path: '/api',
    maxAge: DUREE_SESSION_MS,
  });
}

export const exigerConnexion: RequestHandler = (req, _res, next) => {
  next(req.utilisateur ? undefined : ErreurApi.nonConnecte());
};

/** Réserve la suite aux rôles donnés (contrôle qui fait foi, l'interface ne fait que masquer). */
export function exigerRole(...roles: readonly RoleApi[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.utilisateur) next(ErreurApi.nonConnecte());
    else {
      const autorise = req.utilisateur.roles.some((role) => roles.includes(role));
      next(autorise ? undefined : ErreurApi.interdit());
    }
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
