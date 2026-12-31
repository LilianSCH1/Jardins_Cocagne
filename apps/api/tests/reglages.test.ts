import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { admin, appDeTest, MOT_DE_PASSE, preparerJeu, prismaApi } from './jeu-de-test.js';
import { jetonCsrf } from './csrf.js';

const app = appDeTest();
let cookieThaon: string;

function cookieDe(reponse: request.Response): string {
  return (reponse.headers['set-cookie'] as unknown as string[])
    .find((valeur) => valeur.startsWith(`${NOM_COOKIE}=`))!
    .split(';')[0]!;
}

async function connexion(email: string, jardin = 'thaon'): Promise<string> {
  const reponse = await request(app)
    .post('/api/v1/auth/connexion')
    .set('X-Jardin', jardin)
    .send({ email, motDePasse: MOT_DE_PASSE })
    .expect(200);
  return cookieDe(reponse);
}

beforeAll(async () => {
  await preparerJeu();
  cookieThaon = await connexion('direction@thaon.test');
});
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('Réglages du jardin', () => {
  it('lit la fiche, les saisons, les fermetures et les fériés', async () => {
    const reponse = await request(app)
      .get('/api/v1/reglages')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .expect(200);

    expect(reponse.body.donnees.jardin.slug).toBe('thaon');
    expect(reponse.body.donnees.jardin.periodeAdhesion).toBe('annee_civile');
    expect(reponse.body.donnees.saisons).toEqual([]);
    expect(reponse.body.donnees.joursFeries).toContainEqual({
      date: '2027-05-06',
      motif: 'Ascension',
    });
    expect(reponse.body.donnees.joursFeries).toContainEqual({
      date: '2027-12-26',
      motif: 'Deuxième jour de Noël',
    });
  });

  it('refuse une écriture sans jeton CSRF', async () => {
    const reponse = await request(app)
      .patch('/api/v1/reglages/jardin')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .send({ nom: 'Intrus' })
      .expect(403);
    expect(reponse.body.erreur.code).toBe('csrf_invalide');
  });

  it('met à jour la fiche du jardin courant', async () => {
    const csrf = await jetonCsrf(app);
    const reponse = await request(app)
      .patch('/api/v1/reglages/jardin')
      .set('X-Jardin', 'thaon')
      .set('Cookie', `${cookieThaon}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.jeton)
      .send({
        adresse: '1 chemin des Champs',
        siret: '12345678901234',
        soumisTva: true,
        periodeAdhesion: 'avril_mars',
        dateCharniere: '10-01',
        tarifTrimestriel: 42.5,
      })
      .expect(200);

    expect(reponse.body.donnees).toMatchObject({
      adresse: '1 chemin des Champs',
      siret: '12345678901234',
      soumisTva: true,
      periodeAdhesion: 'avril_mars',
      dateCharniere: '10-01',
      tarifTrimestriel: 42.5,
    });
    const jardin = await admin.jardin.findUniqueOrThrow({ where: { slug: 'thaon' } });
    expect(jardin.soumisTva).toBe(true);
  });

  it('crée une saison et une semaine fermée', async () => {
    const csrf = await jetonCsrf(app);
    const entetes = { Cookie: `${cookieThaon}; ${csrf.cookie}`, 'X-CSRF-Token': csrf.jeton };
    const saison = await request(app)
      .post('/api/v1/reglages/saisons')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: '2027', debut: '2027-01-01', fin: '2027-12-31' })
      .expect(201);
    expect(saison.body.donnees).toMatchObject({ nom: '2027', debut: '2027-01-01' });

    await request(app)
      .post('/api/v1/reglages/fermetures')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ date: '2027-05-17', motif: 'Semaine de fermeture' })
      .expect(201);

    const lecture = await request(app)
      .get('/api/v1/reglages')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .expect(200);
    expect(lecture.body.donnees.saisons).toHaveLength(1);
    expect(lecture.body.donnees.fermetures[0]).toMatchObject({ date: '2027-05-17' });
  });

  it('gère une fermeture en période et un report de tournée', async () => {
    const csrf = await jetonCsrf(app);
    const entetes = { Cookie: `${cookieThaon}; ${csrf.cookie}`, 'X-CSRF-Token': csrf.jeton };
    const jardin = await admin.jardin.findUniqueOrThrow({ where: { slug: 'thaon' } });
    const tournee = await admin.tournee.create({
      data: { jardinId: jardin.id, nom: 'Tournée décalage', jourSemaine: 2 },
    });

    const creation = await request(app)
      .post('/api/v1/reglages/fermetures')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        dateDebut: '2027-07-12',
        dateFin: '2027-07-18',
        type: 'exceptionnelle',
        motif: 'Travaux',
      })
      .expect(201);
    expect(creation.body.donnees).toMatchObject({
      dateDebut: '2027-07-12',
      dateFin: '2027-07-18',
      type: 'exceptionnelle',
    });

    await request(app)
      .put(`/api/v1/reglages/fermetures/${creation.body.donnees.id}/decalages`)
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ tourneeId: tournee.id, dateReport: '2027-07-20' })
      .expect(200);

    const lecture = await request(app)
      .get('/api/v1/reglages')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .expect(200);
    const fermeture = lecture.body.donnees.fermetures.find(
      (f: { id: string }) => f.id === creation.body.donnees.id,
    );
    expect(fermeture.decalages).toEqual([{ tourneeId: tournee.id, dateReport: '2027-07-20' }]);
  });

  it('isole les réglages entre Thaon et Angers', async () => {
    const cookieAngers = await connexion('direction@angers.test', 'angers');
    const csrfAngers = await jetonCsrf(app, 'angers');
    const reponse = await request(app)
      .patch('/api/v1/reglages/jardin')
      .set('X-Jardin', 'angers')
      .set('Cookie', `${cookieAngers}; ${csrfAngers.cookie}`)
      .set('X-CSRF-Token', csrfAngers.jeton)
      .send({ ville: 'Angers' })
      .expect(200);
    expect(reponse.body.donnees.slug).toBe('angers');

    const thaon = await admin.jardin.findUniqueOrThrow({ where: { slug: 'thaon' } });
    expect(thaon.ville).toBe('Thaon-les-Vosges');
  });
});
