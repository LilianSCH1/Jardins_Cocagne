import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { dansJardin } from '../src/contexte.js';
import type { RefNotification } from '../src/mails/notifications.js';
import { jetonCsrf } from './csrf.js';
import { admin, appDeTest, MOT_DE_PASSE, preparerJeu, prismaApi } from './jeu-de-test.js';

/** Lundi 1er mars 2027, 10 h à Paris : les livraisons du mardi commencent le 9 mars. */
const LUNDI = new Date('2027-03-01T09:00:00Z');
const envoyes: RefNotification[] = [];
const app = appDeTest({
  maintenant: () => LUNDI,
  mails: { ajouter: (ref) => Promise.resolve(void envoyes.push(ref)) },
});

let jardinId: string;
let csrf: { jeton: string; cookie: string };
let direction: Record<string, string>;
const ids = {} as Record<
  'saison' | 'produit' | 'type' | 'depotA' | 'depotB' | 'reserve' | 'pro' | 'jeudi',
  string
>;

async function connexion(
  email: string,
  motDePasse = MOT_DE_PASSE,
): Promise<Record<string, string>> {
  const reponse = await request(app)
    .post('/api/v1/auth/connexion')
    .set('X-Jardin', 'thaon')
    .send({ email, motDePasse })
    .expect(200);
  const session = (reponse.headers['set-cookie'] as unknown as string[])
    .find((v) => v.startsWith(`${NOM_COOKIE}=`))!
    .split(';')[0]!;
  return { Cookie: `${session}; ${csrf.cookie}`, 'X-CSRF-Token': csrf.jeton };
}

function poster(chemin: string, entetes: Record<string, string>, corps: object) {
  return request(app).post(`/api/v1${chemin}`).set('X-Jardin', 'thaon').set(entetes).send(corps);
}

const visiteur = () => ({ Cookie: csrf.cookie, 'X-CSRF-Token': csrf.jeton });

function inscription(champs: Record<string, unknown> = {}) {
  return poster('/inscription', visiteur(), {
    nom: 'Martin',
    prenom: 'Julie',
    email: 'julie.martin@exemple.fr',
    codePostal: '88150',
    ville: 'Thaon-les-Vosges',
    motDePasse: 'un mot de passe solide',
    saisonId: ids.saison,
    typeAdhesionId: ids.type,
    produitId: ids.produit,
    depotId: ids.depotA,
    frequence: 'hebdomadaire',
    accepteMails: true,
    accepteConditions: true,
    ...champs,
  });
}

async function creer(entetes: Record<string, string>, chemin: string, corps: object) {
  const reponse = await poster(chemin, entetes, corps).expect(201);
  return reponse.body.donnees.id as string;
}

beforeAll(async () => {
  const jeu = await preparerJeu();
  jardinId = jeu.thaon.id;
  csrf = await jetonCsrf(app);
  direction = await connexion('direction@thaon.test');

  ids.saison = await creer(direction, '/reglages/saisons', {
    nom: '2027',
    debut: '2027-01-04',
    fin: '2027-12-17',
  });
  ids.produit = await creer(direction, '/produits', { nom: 'Panier moyen', prix: 15.5 });
  ids.type = await creer(direction, '/types-adhesion', { nom: 'Annuelle', montant: 20 });
  const depot = (nom: string, extra: object = {}) =>
    creer(direction, '/depots', {
      nom,
      adresse: '1 rue du Test',
      codePostal: '88150',
      ville: 'Thaon-les-Vosges',
      ...extra,
    });
  ids.depotA = await depot('Dépôt A', { capacite: 10 });
  ids.depotB = await depot('Dépôt B', { capacite: 1 });
  ids.reserve = await depot('Entreprise réservée', {
    categorie: 'reserve',
    motDePasse: 'secret-du-depot',
  });
  ids.pro = await depot('Cantine', { categorie: 'professionnel' });
  ids.jeudi = await depot('Dépôt du jeudi');

  const mardi = await creer(direction, '/tournees', {
    nom: 'Mardi',
    jourSemaine: 2,
    couleur: '#c8ec5a',
  });
  const jeudi = await creer(direction, '/tournees', {
    nom: 'Jeudi',
    jourSemaine: 4,
    couleur: '#5ac8ec',
  });
  await request(app)
    .put(`/api/v1/tournees/${mardi}/arrets`)
    .set('X-Jardin', 'thaon')
    .set(direction)
    .send({ depotIds: [ids.depotA, ids.depotB, ids.reserve, ids.pro] })
    .expect(204);
  await request(app)
    .put(`/api/v1/tournees/${jeudi}/arrets`)
    .set('X-Jardin', 'thaon')
    .set(direction)
    .send({ depotIds: [ids.jeudi] })
    .expect(204);
});
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe('Inscription en ligne', () => {
  it('présente l’offre sans connexion, sans les dépôts professionnels', async () => {
    const { body } = await request(app)
      .get('/api/v1/inscription/offre')
      .set('X-Jardin', 'thaon')
      .expect(200);
    expect(body.donnees.saisons.map((s: { nom: string }) => s.nom)).toEqual(['2027']);
    const noms = body.donnees.depots.map((d: { nom: string }) => d.nom);
    expect(noms).toContain('Entreprise réservée');
    expect(noms).not.toContain('Cantine');
    const a = body.donnees.depots.find((d: { nom: string }) => d.nom === 'Dépôt A');
    expect(a).toMatchObject({ placesRestantes: 10, complet: false, jourLivraison: 2 });
    expect(JSON.stringify(body)).not.toContain('motDePasse');
  });

  it('crée le compte, l’adhésion, l’abonnement, le calendrier et l’e-mail de bienvenue', async () => {
    const { body } = await inscription().expect(201);
    expect(body.donnees.premiereLivraison).toBe('2027-03-09');
    expect(body.donnees.nombreLivraisons).toBeGreaterThan(30);

    const livraisons = await dansJardin(admin, jardinId, (tx) =>
      tx.livraison.count({ where: { jardinId, abonnementId: body.donnees.abonnementId } }),
    );
    expect(livraisons).toBe(body.donnees.nombreLivraisons);
    const mail = await dansJardin(admin, jardinId, (tx) =>
      tx.notification.findFirstOrThrow({
        where: { jardinId, adherentId: body.donnees.adherentId },
      }),
    );
    expect(mail).toMatchObject({ destinataire: 'julie.martin@exemple.fr', statut: 'en_attente' });
    expect(mail.corps).toContain('mardi 9 mars 2027');
    expect(envoyes.map((r) => r.id)).toContain(mail.id);

    const places = await request(app)
      .get(`/api/v1/inscription/places?saisonId=${ids.saison}`)
      .set('X-Jardin', 'thaon')
      .expect(200);
    expect(places.body.donnees.find((d: { id: string }) => d.id === ids.depotA)).toMatchObject({
      placesRestantes: 9,
    });
  });

  it('refuse une adresse déjà connue, quelle que soit la casse', async () => {
    const { body } = await inscription({ email: 'Julie.Martin@exemple.fr' }).expect(409);
    expect(body.erreur.code).toBe('adresse_connue');
  });

  it('refuse un dépôt complet', async () => {
    await inscription({ email: 'premier@exemple.fr', depotId: ids.depotB }).expect(201);
    const { body } = await inscription({ email: 'second@exemple.fr', depotId: ids.depotB }).expect(
      409,
    );
    expect(body.erreur.code).toBe('depot_complet');
  });

  it('exige le mot de passe d’un dépôt réservé et cache les dépôts professionnels', async () => {
    await inscription({ email: 'r1@exemple.fr', depotId: ids.reserve }).expect(403);
    await inscription({
      email: 'r1@exemple.fr',
      depotId: ids.reserve,
      motDePasseDepot: 'faux',
    }).expect(403);
    await inscription({
      email: 'r1@exemple.fr',
      depotId: ids.reserve,
      motDePasseDepot: 'secret-du-depot',
    }).expect(201);
    await inscription({ email: 'p1@exemple.fr', depotId: ids.pro }).expect(404);
  });

  it('exige les conditions, un mot de passe long et le jeton CSRF', async () => {
    const sansConditions = await inscription({ email: 'x@exemple.fr', accepteConditions: false });
    expect(sansConditions.status).toBe(400);
    await inscription({ email: 'x@exemple.fr', motDePasse: 'court' }).expect(400);
    await request(app).post('/api/v1/inscription').set('X-Jardin', 'thaon').send({}).expect(403);
  });
});

describe('Espace adhérent', () => {
  let julie: Record<string, string>;

  beforeAll(async () => {
    julie = await connexion('julie.martin@exemple.fr', 'un mot de passe solide');
  });

  it('est réservé aux adhérents connectés', async () => {
    await request(app).get('/api/v1/moi').set('X-Jardin', 'thaon').expect(401);
    await request(app).get('/api/v1/moi').set('X-Jardin', 'thaon').set(direction).expect(403);
  });

  it('montre la fiche, l’adhésion, l’abonnement et la prochaine livraison', async () => {
    const { body } = await request(app)
      .get('/api/v1/moi')
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(200);
    expect(body.donnees.adherent).toMatchObject({ prenom: 'Julie', accepteMails: true });
    expect(body.donnees.adherent).not.toHaveProperty('jetonCalendrier');
    expect(body.donnees.adhesion).toMatchObject({ montant: 20, saison: { nom: '2027' } });
    expect(body.donnees.abonnements).toHaveLength(1);
    expect(body.donnees.prochaineLivraison).toMatchObject({ date: '2027-03-09', depot: 'Dépôt A' });
  });

  it('annonce puis annule une absence, et la retire de la feuille de route', async () => {
    const { body } = await request(app)
      .get('/api/v1/moi/livraisons')
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(200);
    const livraison = body.donnees.find((l: { date: string }) => l.date === '2027-03-16');
    expect(livraison.peutSignalerAbsence).toBe(true);

    const tournees = await request(app)
      .get('/api/v1/tournees')
      .set('X-Jardin', 'thaon')
      .set(direction);
    const mardi = tournees.body.donnees.find((t: { nom: string }) => t.nom === 'Mardi');
    const paniers = async () => {
      const feuille = await request(app)
        .get(`/api/v1/tournees/${mardi.id}/feuille-de-route?date=2027-03-16`)
        .set('X-Jardin', 'thaon')
        .set(direction)
        .expect(200);
      return feuille.body.donnees.arrets.reduce(
        (total: number, a: { paniers: number }) => total + a.paniers,
        0,
      ) as number;
    };
    const avant = await paniers();

    await poster(`/moi/livraisons/${livraison.id}/absence`, julie, {}).expect(204);
    await poster(`/moi/livraisons/${livraison.id}/absence`, julie, {}).expect(409);
    expect(await paniers()).toBe(avant - 1);

    await request(app)
      .delete(`/api/v1/moi/livraisons/${livraison.id}/absence`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(204);
    const apres = await dansJardin(admin, jardinId, (tx) =>
      tx.livraison.findUniqueOrThrow({ where: { id: livraison.id } }),
    );
    expect(apres.statut).toBe('prevue');
  });

  it('refuse une absence à moins de deux jours de la livraison', async () => {
    const veille = appDeTest({ maintenant: () => new Date('2027-03-08T09:00:00Z') });
    const { body } = await request(app)
      .get('/api/v1/moi/livraisons')
      .set('X-Jardin', 'thaon')
      .set(julie);
    const premiere = body.donnees[0];
    const reponse = await request(veille)
      .post(`/api/v1/moi/livraisons/${premiere.id}/absence`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(409);
    expect(reponse.body.erreur.code).toBe('livraison_figee');
  });

  it('ne laisse pas un adhérent toucher aux livraisons d’un autre', async () => {
    const autre = await connexion('premier@exemple.fr', 'un mot de passe solide');
    const { body } = await request(app)
      .get('/api/v1/moi/livraisons')
      .set('X-Jardin', 'thaon')
      .set(julie);
    await poster(`/moi/livraisons/${body.donnees[3].id}/absence`, autre, {}).expect(404);
    await poster('/moi/livraisons/pas-un-uuid/absence', autre, {}).expect(404);
  });

  it('change de dépôt le même jour de livraison seulement', async () => {
    const moi = await request(app).get('/api/v1/moi').set('X-Jardin', 'thaon').set(julie);
    const abonnementId = moi.body.donnees.abonnements[0].id;

    const choix = await request(app)
      .get(`/api/v1/moi/abonnements/${abonnementId}/depots`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(200);
    const noms = choix.body.donnees.map((d: { nom: string }) => d.nom);
    expect(noms).toEqual(['Entreprise réservée']); // B complet, A actuel, jeudi exclu

    const jeudi = await request(app)
      .put(`/api/v1/moi/abonnements/${abonnementId}/depot`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .send({ depotId: ids.jeudi })
      .expect(409);
    expect(jeudi.body.erreur.code).toBe('jour_different');
    await request(app)
      .put(`/api/v1/moi/abonnements/${abonnementId}/depot`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .send({ depotId: ids.depotB })
      .expect(409);
    await request(app)
      .put(`/api/v1/moi/abonnements/${abonnementId}/depot`)
      .set('X-Jardin', 'thaon')
      .set(julie)
      .send({ depotId: ids.reserve, motDePasseDepot: 'secret-du-depot' })
      .expect(204);
    const apres = await request(app).get('/api/v1/moi').set('X-Jardin', 'thaon').set(julie);
    expect(apres.body.donnees.abonnements[0].depot.nom).toBe('Entreprise réservée');
  });

  it('bloque un adhérent après cinq mots de passe de dépôt erronés, sans gêner les autres', async () => {
    const isolee = appDeTest({ maintenant: () => LUNDI });
    const premier = await connexion('premier@exemple.fr', 'un mot de passe solide');
    const essayer = async (entetes: Record<string, string>, motDePasseDepot: string) => {
      const moi = await request(isolee).get('/api/v1/moi').set('X-Jardin', 'thaon').set(entetes);
      return request(isolee)
        .put(`/api/v1/moi/abonnements/${moi.body.donnees.abonnements[0].id}/depot`)
        .set('X-Jardin', 'thaon')
        .set(entetes)
        .send({ depotId: ids.reserve, motDePasseDepot });
    };
    for (let i = 0; i < 5; i++) expect((await essayer(premier, `faux-${i}`)).status).toBe(403);
    const bloque = await essayer(premier, 'secret-du-depot');
    expect(bloque.status).toBe(429);
    expect(bloque.body.erreur.code).toBe('trop_de_tentatives');
    // Julie est déjà dans ce dépôt : son erreur métier prouve que sa limite est à part.
    expect((await essayer(julie, 'faux')).body.erreur.code).toBe('meme_depot');
  });

  it('enregistre les consentements avec leur date et exporte les données', async () => {
    const { body } = await request(app)
      .patch('/api/v1/moi/preferences')
      .set('X-Jardin', 'thaon')
      .set(julie)
      .send({ accepteSms: true, telephone: '0600000000' })
      .expect(200);
    expect(body.donnees).toMatchObject({
      accepteSms: true,
      telephone: '0600000000',
      consentementLe: LUNDI.toISOString(),
    });

    const export_ = await request(app)
      .get('/api/v1/moi/donnees')
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(200);
    expect(export_.headers['content-disposition']).toContain('attachment');
    expect(export_.body.donnees.abonnements[0].livraisons.length).toBeGreaterThan(30);
    expect(export_.body.donnees.emails.length).toBeGreaterThan(0);
    expect(JSON.stringify(export_.body)).not.toContain('motDePasse');
  });
});

describe('Calendrier iCal', () => {
  it('sert les livraisons par un lien secret, limité au jardin, renouvelable', async () => {
    const julie = await connexion('julie.martin@exemple.fr', 'un mot de passe solide');
    const { body } = await request(app)
      .get('/api/v1/moi/calendrier')
      .set('X-Jardin', 'thaon')
      .set(julie)
      .expect(200);
    const url = body.donnees.url as string;
    expect(url).toMatch(/^\/api\/v1\/ical\/[A-Za-z0-9_-]{43}\.ics$/);

    const ics = await request(app).get(url).set('X-Jardin', 'thaon').expect(200);
    expect(ics.headers['content-type']).toContain('text/calendar');
    expect(ics.text).toContain('DTSTART;VALUE=DATE:20270309');
    expect(ics.text).toContain('Entreprise réservée');

    // Le jeton d'un adhérent de Thaon n'ouvre rien à Angers (RLS).
    await request(app).get(url).set('X-Jardin', 'angers').expect(404);

    const renouvele = await poster('/moi/calendrier/renouveler', julie, {}).expect(200);
    expect(renouvele.body.donnees.url).not.toBe(url);
    await request(app).get(url).set('X-Jardin', 'thaon').expect(404);
  });
});

describe('Application des droits', () => {
  it('garde fermé l’espace à un compte adhérent sans fiche', async () => {
    const compte = await connexion('adherent@thaon.test');
    const { body } = await request(app as Express)
      .get('/api/v1/moi')
      .set('X-Jardin', 'thaon')
      .set(compte)
      .expect(404);
    expect(body.erreur.message).toContain('Aucune fiche');
  });
});
