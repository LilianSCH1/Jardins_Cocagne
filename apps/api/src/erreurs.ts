import { Prisma } from '@prisma/client';
import type { ReponseErreur } from '@cocagne/shared';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { z } from 'zod';

/**
 * Format unique des erreurs de l'API : `{ erreur: { code, message, details? } }`.
 *
 * Le message est écrit pour un humain, en français, et peut être affiché tel quel
 * (« Le code postal doit contenir 5 chiffres » plutôt que « Erreur 400 »). Le code
 * sert aux programmes.
 */
export class ErreurApi extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    message: string,
    readonly details?: ReponseErreur['erreur']['details'],
  ) {
    super(message);
    this.name = 'ErreurApi';
  }

  static introuvable(message: string): ErreurApi {
    return new ErreurApi(404, 'introuvable', message);
  }

  static nonConnecte(): ErreurApi {
    return new ErreurApi(401, 'non_connecte', 'Connectez-vous pour accéder à cette page.');
  }

  static interdit(): ErreurApi {
    return new ErreurApi(403, 'interdit', 'Votre rôle ne donne pas accès à cette action.');
  }

  static invalide(erreur: z.ZodError): ErreurApi {
    const details = erreur.issues.map((i) => ({
      champ: i.path.join('.') || '(requête)',
      message: i.message,
    }));
    const premier = details[0];
    const message =
      details.length === 1 && premier
        ? premier.message
        : `${details.length} champs sont à corriger.`;
    return new ErreurApi(400, 'donnees_invalides', message, details);
  }
}

/** Valide une valeur avec Zod ; lève une `ErreurApi` 400 lisible si elle est refusée. */
export function valider<T extends z.ZodType>(schema: T, valeur: unknown): z.infer<T> {
  const resultat = schema.safeParse(valeur);
  if (!resultat.success) throw ErreurApi.invalide(resultat.error);
  return resultat.data;
}

export const routeInconnue: RequestHandler = (req, _res, next) => {
  next(new ErreurApi(404, 'route_inconnue', `Aucune route ne répond à ${req.method} ${req.path}.`));
};

export const gererErreurs: ErrorRequestHandler = (erreur: unknown, req, res, _next) => {
  if (erreur instanceof ErreurApi) {
    const corps: ReponseErreur = { erreur: { code: erreur.code, message: erreur.message } };
    if (erreur.details) corps.erreur.details = erreur.details;
    res.status(erreur.statut).json(corps);
    return;
  }

  // Toutes les connexions à la base sont occupées : refus temporaire, pas une panne.
  if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2028') {
    res
      .status(503)
      .set('Retry-After', '2')
      .json({
        erreur: {
          code: 'serveur_occupe',
          message: 'Le serveur est très sollicité. Réessayez dans quelques secondes.',
        },
      } satisfies ReponseErreur);
    return;
  }

  // Corps JSON illisible, signalé par express.json().
  if (estErreurDeSyntaxe(erreur)) {
    res.status(400).json({
      erreur: {
        code: 'json_invalide',
        message: "Le corps de la requête n'est pas un JSON valide.",
      },
    } satisfies ReponseErreur);
    return;
  }

  req.log?.error({ err: erreur }, 'Erreur non gérée');
  res.status(500).json({
    erreur: {
      code: 'erreur_interne',
      message: "Une erreur inattendue s'est produite. L'équipe technique a été prévenue.",
    },
  } satisfies ReponseErreur);
};

function estErreurDeSyntaxe(erreur: unknown): boolean {
  return (
    erreur instanceof SyntaxError &&
    'type' in erreur &&
    (erreur as { type?: string }).type === 'entity.parse.failed'
  );
}
