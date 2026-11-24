import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { admin, appDeTest, MOT_DE_PASSE, preparerJeu, prismaApi } from './jeu-de-test.js';
import { jetonCsrf } from './csrf.js';

const app = appDeTest();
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
  const cookie = await connexion();
  const csrf = await jetonCsrf(app);
  entetes = { Cookie: `${cookie}; ${csrf.cookie}`, 'X-CSRF-Token': csrf.jeton };
});
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('Jalon Démo métier', () => {
  it('crée un adhérent, l’abonne, génère 25 livraisons et prépare la feuille de route', async () => {
    const saison = await request(app)
      .post('/api/v1/reglages/saisons')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: '2027', debut: '2027-01-04', fin: '2027-12-17' })
      .expect(201);
    const depot = await request(app)
      .post('/api/v1/depots')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        nom: 'Mairie de Thaon',
        adresse: '1 place de la Mairie',
        codePostal: '88150',
        ville: 'Thaon-les-Vosges',
        capacite: 1,
        referent: 'Mme Martin',
        telephone: '0600000000',
      })
      .expect(201);
    const tournee = await request(app)
      .post('/api/v1/tournees')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        nom: 'Tournée du mardi',
        nomCourt: 'Mardi',
        jourSemaine: 2,
        jourPreparation: 1,
        couleur: '#c8ec5a',
      })
      .expect(201);
    await request(app)
      .put(`/api/v1/tournees/${tournee.body.donnees.id}/arrets`)
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ depotIds: [depot.body.donnees.id] })
      .expect(204);
    const produit = await request(app)
      .post('/api/v1/produits')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: 'Panier moyen', prix: 15.5 })
      .expect(201);
    const adherent = await request(app)
      .post('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({ nom: 'Durand', prenom: 'Claire', codePostal: '88150', ville: 'Thaon-les-Vosges' })
      .expect(201);

    const abonnement = await request(app)
      .post('/api/v1/abonnements')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        adherentId: adherent.body.donnees.id,
        produitId: produit.body.donnees.id,
        depotId: depot.body.donnees.id,
        tourneeId: tournee.body.donnees.id,
        saisonId: saison.body.donnees.id,
        frequence: 'hebdomadaire',
        debut: '2027-01-05',
        nombreLivraisons: 25,
      })
      .expect(201);

    const calendrier = await request(app)
      .post(`/api/v1/abonnements/${abonnement.body.donnees.id}/calendrier`)
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({})
      .expect(201);
    expect(calendrier.body.donnees.dates).toHaveLength(25);
    expect(calendrier.body.donnees.manquantes).toBe(0);

    const premiereDate = calendrier.body.donnees.dates[0] as string;
    const feuille = await request(app)
      .get(`/api/v1/tournees/${tournee.body.donnees.id}/feuille-de-route`)
      .query({ date: premiereDate })
      .set('X-Jardin', 'thaon')
      .set('Cookie', entetes['Cookie']!)
      .expect(200);
    expect(feuille.body.donnees.arrets[0]).toMatchObject({ paniers: 1 });
    expect(feuille.body.donnees.arrets[0].adherents[0]).toMatchObject({
      nom: 'Durand',
      prenom: 'Claire',
    });
  });

  it('refuse un second abonnement dans un dépôt complet', async () => {
    const saison = await admin.saison.findFirstOrThrow({ where: { nom: '2027' } });
    const depot = await admin.depot.findFirstOrThrow({ where: { nom: 'Mairie de Thaon' } });
    const produit = await admin.produit.findFirstOrThrow({ where: { nom: 'Panier moyen' } });
    const tournee = await admin.tournee.findFirstOrThrow({ where: { nom: 'Tournée du mardi' } });
    const adherent = await admin.adherent.create({
      data: {
        jardinId: depot.jardinId,
        nom: 'Second',
        prenom: 'Test',
        codePostal: '88150',
        ville: 'Thaon',
      },
    });
    const reponse = await request(app)
      .post('/api/v1/abonnements')
      .set('X-Jardin', 'thaon')
      .set(entetes)
      .send({
        adherentId: adherent.id,
        produitId: produit.id,
        depotId: depot.id,
        tourneeId: tournee.id,
        saisonId: saison.id,
        frequence: 'hebdomadaire',
        debut: '2027-01-05',
        nombreLivraisons: 25,
      })
      .expect(409);
    expect(reponse.body.erreur.code).toBe('depot_complet');
  });
});
