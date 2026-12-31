import type { PrismaClient } from '@prisma/client';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

import {
  routesAdherents,
  routesAdhesions,
  routesCategories,
  routesTypesAdhesion,
} from './adherents.js';
import { routesAbonnements, routesProduits } from './abonnements.js';
import { routesCalendrier } from './calendrier.js';
import { routesDepots, routesTournees } from './depots.js';
import { authentifier, routesAuth } from './auth.js';
import { resoudreJardin } from './contexte.js';
import { verifierCsrf } from './csrf.js';
import { routesEspaceAdherent } from './espace-adherent.js';
import { gererErreurs, routeInconnue } from './erreurs.js';
import { routesIcal } from './ical.js';
import { routesInscription } from './inscription.js';
import { routesJardins } from './jardins.js';
import { fileInactive, type FileMails } from './mails/notifications.js';
import { routesReglages } from './reglages.js';

export interface Dependances {
  readonly prisma: PrismaClient;
  readonly journal?: Logger;
  /** Jardin utilisé sans sous-domaine ni en-tête X-Jardin (développement). */
  readonly jardinParDefaut?: string;
  readonly cookieSecurise?: boolean;
  readonly limiteConnexions?: number;
  /** Inscriptions en ligne permises par adresse IP et par heure. */
  readonly limiteInscriptions?: number;
  /** File d'envoi des e-mails ; sans Redis, ils attendent en base. */
  readonly mails?: FileMails;
  /** Horloge, fixée par les tests. */
  readonly maintenant?: () => Date;
  /** Ouvre `/auth/demo` : essai de chaque rôle sans mot de passe (voir `OptionsAuth`). */
  readonly accesDemo?: boolean;
}

export const VERSION_API = '0.2.0';

/**
 * Construit l'application sans la démarrer, pour que Supertest puisse l'appeler
 * sans ouvrir de port.
 */
export function creerApp({
  prisma,
  journal,
  jardinParDefaut,
  cookieSecurise = false,
  limiteConnexions = 10,
  limiteInscriptions = 5,
  mails = fileInactive,
  maintenant = () => new Date(),
  accesDemo = false,
}: Dependances): Express {
  const app = express();

  app.disable('x-powered-by');
  // Derrière Nginx (réseau Docker) : l'adresse du client vient de X-Forwarded-For.
  app.set('trust proxy', 'loopback, uniquelocal');
  app.use(helmet());
  if (journal) app.use(pinoHttp({ logger: journal }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/sante', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ statut: 'ok', version: VERSION_API, base: 'ok' });
    } catch {
      res.status(503).json({ statut: 'degrade', version: VERSION_API, base: 'injoignable' });
    }
  });

  // Fiches publiques du réseau : aucune donnée propre à un jardin.
  app.use('/api/v1/jardins', routesJardins(prisma));

  // Tout le reste s'adresse à un jardin, et éventuellement à une personne connectée.
  const parJardin = Router();
  parJardin.use(resoudreJardin(prisma, jardinParDefaut), authentifier(prisma));
  parJardin.use('/auth', routesAuth(prisma, { cookieSecurise, limiteConnexions, accesDemo }));
  // Lien iCal lu par les agendas : lecture seule, protégée par son jeton secret.
  parJardin.use('/ical', routesIcal(prisma));
  // Toutes les écritures suivantes exigent le jeton CSRF de la session same-origin.
  parJardin.use(verifierCsrf);
  parJardin.use('/reglages', routesReglages(prisma));
  parJardin.use('/adherents', routesAdherents(prisma));
  parJardin.use('/categories', routesCategories(prisma));
  parJardin.use('/types-adhesion', routesTypesAdhesion(prisma));
  parJardin.use('/adhesions', routesAdhesions(prisma));
  parJardin.use('/depots', routesDepots(prisma));
  parJardin.use('/tournees', routesTournees(prisma));
  parJardin.use('/produits', routesProduits(prisma));
  parJardin.use('/abonnements', routesAbonnements(prisma));
  parJardin.use(routesCalendrier(prisma));
  // Phase 3 : inscription ouverte aux visiteurs et espace de l'adhérent connecté.
  parJardin.use(
    '/inscription',
    routesInscription(prisma, { mails, maintenant, limite: limiteInscriptions }),
  );
  parJardin.use('/moi', routesEspaceAdherent(prisma, { mails, maintenant }));
  app.use('/api/v1', parJardin);

  app.use(routeInconnue);
  app.use(gererErreurs);

  return app;
}
