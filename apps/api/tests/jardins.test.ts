import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { VERSION_API } from '../src/app.js';
import { admin, appDeTest, preparerJeu, prismaApi } from './jeu-de-test.js';

const app = appDeTest();

beforeAll(preparerJeu);
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('GET /api/sante', () => {
  it('confirme que la base répond', async () => {
    const reponse = await request(app).get('/api/sante').expect(200);

    expect(reponse.body).toEqual({ statut: 'ok', version: VERSION_API, base: 'ok' });
    expect(reponse.headers['x-powered-by']).toBeUndefined();
  });
});

describe('GET /api/v1/jardins', () => {
  it('liste les jardins du réseau, par ordre alphabétique', async () => {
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

  it('répond 404 au format commun sur un jardin inconnu', async () => {
    const reponse = await request(app).get('/api/v1/jardins/brest').expect(404);

    expect(reponse.body.erreur).toEqual({
      code: 'introuvable',
      message: "Aucun jardin ne porte l'adresse « brest ».",
    });
  });
});

describe('Erreurs communes', () => {
  it('répond 404 au format commun sur une route inconnue', async () => {
    const reponse = await request(app)
      .get('/api/v1/nulle-part')
      .set('X-Jardin', 'thaon')
      .expect(404);

    expect(reponse.body.erreur.code).toBe('route_inconnue');
  });

  it('refuse un JSON illisible', async () => {
    const reponse = await request(app)
      .post('/api/v1/auth/connexion')
      .set('X-Jardin', 'thaon')
      .set('Content-Type', 'application/json')
      .send('{"email":')
      .expect(400);

    expect(reponse.body.erreur.code).toBe('json_invalide');
  });

  it('refuse un jardin inconnu dans l’en-tête X-Jardin', async () => {
    const reponse = await request(app).get('/api/v1/auth/moi').set('X-Jardin', 'brest').expect(404);

    expect(reponse.body.erreur.code).toBe('jardin_inconnu');
  });
});
