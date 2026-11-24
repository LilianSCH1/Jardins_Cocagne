import { randomBytes, timingSafeEqual } from 'node:crypto';

import type { Request, RequestHandler, Response } from 'express';

import { ErreurApi } from './erreurs.js';

export const NOM_COOKIE_CSRF = 'cocagne_csrf';
const METHODES_MUTANTES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Jeton aléatoire, lisible par le JavaScript same-origin, jamais stocké en base. */
export function emettreJetonCsrf(res: Response, cookieSecurise: boolean): string {
  const jeton = randomBytes(32).toString('base64url');
  res.cookie(NOM_COOKIE_CSRF, jeton, {
    httpOnly: false,
    secure: cookieSecurise,
    sameSite: 'lax',
    path: '/api',
    maxAge: 8 * 60 * 60 * 1000,
  });
  return jeton;
}

/**
 * Double-submit cookie : le jeton du cookie doit être recopié dans l'en-tête
 * `X-CSRF-Token`. Un site tiers peut déclencher la requête, mais ne peut pas lire
 * le cookie same-origin pour fabriquer l'en-tête. Les lectures restent libres.
 */
export const verifierCsrf: RequestHandler = (req, _res, next) => {
  if (!METHODES_MUTANTES.has(req.method)) {
    next();
    return;
  }

  const cookie = lireCookie(req, NOM_COOKIE_CSRF);
  const entete = req.get('x-csrf-token');
  if (
    !cookie ||
    !entete ||
    cookie.length !== entete.length ||
    !timingSafeEqual(Buffer.from(cookie), Buffer.from(entete))
  ) {
    next(
      new ErreurApi(
        403,
        'csrf_invalide',
        'Jeton de sécurité absent ou expiré. Rechargez la page puis réessayez.',
      ),
    );
    return;
  }
  next();
};

function lireCookie(req: Request, nom: string): string | undefined {
  for (const morceau of req.headers.cookie?.split(';') ?? []) {
    const [cle, ...valeur] = morceau.trim().split('=');
    if (cle === nom) return decodeURIComponent(valeur.join('='));
  }
  return undefined;
}
