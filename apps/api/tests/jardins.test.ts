import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { creerApp } from '../src/app.js';

/**
 * Tests d'API sur une vraie base PostgreSQL (DATABASE_URL), migrée au préalable
 * par `npm run prisma:deploy`.
 */
const prisma = new PrismaClient();
const app = creerApp({ prisma });

beforeAll(async () => {
  await prisma.jardin.deleteMany();
  await prisma.jardin.createMany({
    data: [
      {
        slug: 'thaon',
        nom: 'Jardin de Cocagne de Thaon-les-Vosges',
        codePostal: '88150',
        ville: 'Thaon-les-Vosges',
        latitude: 48.2534,
        longitude: 6.4256,
      },
      { slug: 'angers', nom: 'Jardin de Cocagne angevin', codePostal: '49000', ville: 'Angers' },
    ],
  });
});

afterAll(() => prisma.$disconnect());

describe('GET /api/sante', () => {
  it('confirme que la base répond', async () => {
    const reponse = await request(app).get('/api/sante').expect(200);

    expect(reponse.body).toEqual({ statut: 'ok', version: '0.1.0', base: 'ok' });
    expect(reponse.headers['x-powered-by']).toBeUndefined();
  });
});

describe('GET /api/v1/jardins', () => {
  it('liste les jardins lus dans PostgreSQL, par ordre alphabétique', async () => {
    const reponse = await request(app).get('/api/v1/jardins').expect(200);

    expect(reponse.body.donnees.map((j: { slug: string }) => j.slug)).toEqual(['angers', 'thaon']);
  });

  it('renvoie la fiche publique du jardin de Thaon', async () => {
    const reponse = await request(app).get('/api/v1/jardins/thaon').expect(200);

    expect(reponse.body.donnees).toEqual({
      slug: 'thaon',
      nom: 'Jardin de Cocagne de Thaon-les-Vosges',
      ville: 'Thaon-les-Vosges',
      codePostal: '88150',
      position: { latitude: 48.2534, longitude: 6.4256 },
    });
  });

  it('répond 404 sur un jardin inconnu', async () => {
    const reponse = await request(app).get('/api/v1/jardins/brest').expect(404);

    expect(reponse.body.erreur.code).toBe('introuvable');
  });
});
