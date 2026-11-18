import { Writable } from 'node:stream';

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { creerApp } from '../src/app.js';
import { creerJournal } from '../src/journal.js';
import { MOT_DE_PASSE, admin, preparerJeu, prismaApi } from './jeu-de-test.js';

beforeAll(preparerJeu);
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('Journaux', () => {
  it("n'écrivent ni le cookie de session ni son envoi", async () => {
    let ecrit = '';
    const sortie = new Writable({
      write(morceau, _encodage, suite) {
        ecrit += String(morceau);
        suite();
      },
    });
    const app = creerApp({ prisma: prismaApi, journal: creerJournal({ niveau: 'info' }, sortie) });

    const connexion = await request(app)
      .post('/api/v1/auth/connexion')
      .set('X-Jardin', 'thaon')
      .send({ email: 'direction@thaon.test', motDePasse: MOT_DE_PASSE })
      .expect(200);
    const cookie = (connexion.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!;
    await request(app).get('/api/v1/auth/moi').set('X-Jardin', 'thaon').set('Cookie', cookie);

    const jeton = cookie.split('=')[1]!;
    expect(ecrit).toContain('[masqué]');
    expect(ecrit).not.toContain(jeton);
    expect(ecrit).not.toContain(MOT_DE_PASSE);
  });
});
