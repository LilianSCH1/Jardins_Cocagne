import type { PrismaClient } from '@prisma/client';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

import { routesJardins } from './jardins.js';

export interface Dependances {
  readonly prisma: PrismaClient;
  readonly journal?: Logger;
}

export const VERSION_API = '0.1.0';

/**
 * Construit l'application sans la démarrer, pour que Supertest puisse l'appeler
 * sans ouvrir de port.
 */
export function creerApp({ prisma, journal }: Dependances): Express {
  const app = express();

  app.disable('x-powered-by');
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

  app.use('/api/v1/jardins', routesJardins(prisma));

  app.use((req, res) => {
    res.status(404).json({
      erreur: {
        code: 'route_inconnue',
        message: `Aucune route ne répond à ${req.method} ${req.path}.`,
      },
    });
  });

  return app;
}
