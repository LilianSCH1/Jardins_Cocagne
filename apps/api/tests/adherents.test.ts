import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { admin, appDeTest, MOT_DE_PASSE, preparerJeu, prismaApi } from './jeu-de-test.js';
import { jetonCsrf } from './csrf.js';

const app = appDeTest();
let cookie: string;
let csrf: { jeton: string; cookie: string };
let entetes: Record<string, string>;

async function connexion(): Promise<string> {
  const reponse = await request(app)
    .post('/api/v1/auth/connexion')
    .set('X-Jardin', 'thaon')
    .send({ email: 'direction@thaon.test', motDePasse: MOT_DE_PASSE })
    .expect(200);
  return (reponse.headers['set-cookie'] as unknown as string[])
    .find((valeur) => valeur.startsWith(`${NOM_COOKIE}=`))!
    .split(';')[0]!;
}

beforeAll(async () => {
  await preparerJeu();
  cookie = await connexion();
  csrf = await jetonCsrf(app);
  entetes = { Cookie: `${cookie}; ${csrf.cookie}`, 'X-CSRF-Token': csrf.jeton };
});
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('Adhérents et adhésions', () => {
  it('crée une catégorie, un type, un adhérent et son adhésion', async () => {
    const saison = await request(app)
      .post('/api/v1/reglages/saisons')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: '2027', debut: '2027-01-01', fin: '2027-12-31' })
      .expect(201);
    const categorie = await request(app)
      .post('/api/v1/categories')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: 'Solidaire' })
      .expect(201);
    const type = await request(app)
      .post('/api/v1/types-adhesion')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: 'Soutien', montant: 30 })
      .expect(201);
    const adherent = await request(app)
      .post('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        nom: 'Martin',
        prenom: 'Alice',
        codePostal: '88150',
        ville: 'Thaon-les-Vosges',
        categorieId: categorie.body.donnees.id,
      })
      .expect(201);
    const adhesion = await request(app)
      .post('/api/v1/adhesions')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        adherentId: adherent.body.donnees.id,
        typeAdhesionId: type.body.donnees.id,
        saisonId: saison.body.donnees.id,
        payeeLe: '2027-02-01',
      })
      .expect(201);

    expect(adhesion.body.donnees.montant).toBe(30);
    const relecture = await request(app)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(200);
    expect(relecture.body.donnees.some((a: { nom: string }) => a.nom === 'Martin')).toBe(true);
  });

  it('applique le tarif trimestriel après la date charnière', async () => {
    await request(app)
      .patch('/api/v1/reglages/jardin')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ dateCharniere: '01-31', tarifTrimestriel: 12 })
      .expect(200);
    const saison = await admin.saison.findFirstOrThrow({ where: { nom: '2027' } });
    const adherent = await admin.adherent.findFirstOrThrow({ where: { nom: 'Martin' } });
    const type = await admin.typeAdhesion.findFirstOrThrow({ where: { nom: 'Soutien' } });
    const adhesion = await request(app)
      .post('/api/v1/adhesions')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        adherentId: adherent.id,
        typeAdhesionId: type.id,
        saisonId: saison.id,
        payeeLe: '2027-06-01',
      })
      .expect(201);
    expect(adhesion.body.donnees.montant).toBe(12);
  });

  it("refuse un adhérent d'Angers dans le jardin de Thaon", async () => {
    const autre = await admin.adherent.findFirstOrThrow({
      where: { jardin: { slug: 'angers' } },
    });
    await request(app)
      .get(`/api/v1/adherents/${autre.id}`)
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(404);
  });
});
