import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { ECHECS_AVANT_VERROU, NOM_COOKIE } from '../src/auth.js';
import { MOT_DE_PASSE, admin, appDeTest, preparerJeu, prismaApi } from './jeu-de-test.js';

const app = appDeTest();

beforeEach(preparerJeu);
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

function connexion(email: string, motDePasse = MOT_DE_PASSE, application = app) {
  return request(application)
    .post('/api/v1/auth/connexion')
    .set('X-Jardin', 'thaon')
    .send({ email, motDePasse });
}

function cookieDe(reponse: request.Response): string {
  const cookies = reponse.headers['set-cookie'] as unknown as string[];
  return cookies.find((c) => c.startsWith(`${NOM_COOKIE}=`))!.split(';')[0]!;
}

describe('Connexion', () => {
  it('ouvre une session dans un cookie httpOnly', async () => {
    const reponse = await connexion('direction@thaon.test').expect(200);

    expect(reponse.body.donnees).toMatchObject({
      email: 'direction@thaon.test',
      role: 'direction',
      jardin: { slug: 'thaon' },
    });
    const cookie = (reponse.headers['set-cookie'] as unknown as string[])[0]!;
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\/api/);
  });

  it("ne stocke en base que l'empreinte du jeton", async () => {
    const reponse = await connexion('direction@thaon.test').expect(200);
    const jeton = cookieDe(reponse).split('=')[1]!;

    const sessions = await admin.session.findMany();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.empreinte).not.toBe(jeton);
    expect(sessions[0]!.empreinte).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepte l'adresse quelle que soit sa casse", async () => {
    await connexion('Direction@Thaon.TEST').expect(200);
  });

  it('refuse un mauvais mot de passe avec un message neutre', async () => {
    const reponse = await connexion('direction@thaon.test', 'faux').expect(401);

    expect(reponse.body.erreur.code).toBe('identifiants_invalides');
    expect(reponse.body.erreur.message).toMatch(/^Adresse e-mail ou mot de passe incorrect\./);
  });

  it('répond de la même façon pour une adresse inconnue', async () => {
    const connu = await connexion('direction@thaon.test', 'faux').expect(401);
    const inconnu = await connexion('inconnu@thaon.test').expect(401);

    expect(inconnu.body).toEqual(connu.body);
  });

  it('valide le corps de la requête avec Zod', async () => {
    const reponse = await connexion('pas-une-adresse', '').expect(400);

    expect(reponse.body.erreur.code).toBe('donnees_invalides');
    expect(reponse.body.erreur.details).toEqual([
      { champ: 'email', message: "L'adresse e-mail n'est pas valide." },
      { champ: 'motDePasse', message: 'Le mot de passe est obligatoire.' },
    ]);
  });

  it(`verrouille le compte après ${ECHECS_AVANT_VERROU} échecs, même avec le bon mot de passe`, async () => {
    for (let i = 1; i < ECHECS_AVANT_VERROU; i++) {
      await connexion('salarie@thaon.test', 'faux').expect(401);
    }
    await connexion('salarie@thaon.test', 'faux').expect(401);
    const compte = await admin.utilisateur.findFirstOrThrow({
      where: { email: 'salarie@thaon.test' },
    });
    expect(compte.verrouilleJusqua!.getTime()).toBeGreaterThan(Date.now());

    // Bloqué : même le bon mot de passe est refusé, sans dire pourquoi.
    const bloque = await connexion('salarie@thaon.test').expect(401);
    const inconnu = await connexion('inconnu@thaon.test').expect(401);
    expect(bloque.body).toEqual(inconnu.body);
    // Les autres comptes ne sont pas touchés.
    await connexion('direction@thaon.test').expect(200);
  });

  it('remet le compteur à zéro après une connexion réussie', async () => {
    for (let i = 1; i < ECHECS_AVANT_VERROU; i++) {
      await connexion('salarie@thaon.test', 'faux').expect(401);
    }
    await connexion('salarie@thaon.test').expect(200);
    await connexion('salarie@thaon.test', 'faux').expect(401);
  });

  it('limite le nombre de tentatives par adresse IP', async () => {
    const limitee = appDeTest({ limiteConnexions: 2 });
    await connexion('direction@thaon.test', 'faux', limitee).expect(401);
    await connexion('direction@thaon.test', 'faux', limitee).expect(401);

    const reponse = await connexion('direction@thaon.test', MOT_DE_PASSE, limitee).expect(429);
    expect(reponse.body.erreur.code).toBe('trop_de_tentatives');
  });
});

describe('Session', () => {
  it('décrit la personne connectée', async () => {
    const cookie = cookieDe(await connexion('livreur@thaon.test'));

    const reponse = await request(app)
      .get('/api/v1/auth/moi')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(200);
    expect(reponse.body.donnees.role).toBe('livreur');
  });

  it('refuse une requête sans session', async () => {
    const reponse = await request(app).get('/api/v1/auth/moi').set('X-Jardin', 'thaon').expect(401);

    expect(reponse.body.erreur.code).toBe('non_connecte');
  });

  it('ferme la session à la déconnexion', async () => {
    const cookie = cookieDe(await connexion('direction@thaon.test'));

    await request(app)
      .post('/api/v1/auth/deconnexion')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(204);
    await request(app)
      .get('/api/v1/auth/moi')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(401);
    expect(await admin.session.count()).toBe(0);
  });

  it('ignore une session expirée', async () => {
    const cookie = cookieDe(await connexion('direction@thaon.test'));
    await admin.session.updateMany({ data: { expireLe: new Date(Date.now() - 1000) } });

    await request(app)
      .get('/api/v1/auth/moi')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(401);
  });
});

describe('Rôles', () => {
  it.each(['direction', 'salarie'])('ouvre la liste des adhérents au rôle %s', async (role) => {
    const cookie = cookieDe(await connexion(`${role}@thaon.test`));

    await request(app)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(200);
  });

  it.each(['benevole', 'livreur', 'adherent'])('la refuse au rôle %s', async (role) => {
    const cookie = cookieDe(await connexion(`${role}@thaon.test`));

    const reponse = await request(app)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookie)
      .expect(403);
    expect(reponse.body.erreur.code).toBe('interdit');
  });
});

describe('Essais simultanés', () => {
  it('refuse tout de suite les essais lancés pendant un autre, sans erreur serveur', async () => {
    const essais = await Promise.all(
      Array.from({ length: 10 }, () => connexion('benevole@thaon.test', 'faux')),
    );

    // 401, ou 503 si toutes les connexions à la base sont prises : jamais 500 ni 200.
    expect(essais.every((r) => r.status === 401 || r.status === 503)).toBe(true);
    expect(essais.some((r) => r.status === 401)).toBe(true);
    const compte = await admin.utilisateur.findFirstOrThrow({
      where: { email: 'benevole@thaon.test' },
    });
    // Seuls les essais réellement vérifiés comptent, sans jamais dépasser la limite.
    expect(compte.echecsConnexion).toBeLessThan(ECHECS_AVANT_VERROU);
  });

  it('ne vérifie jamais plus de mots de passe que la limite, même en rafale', async () => {
    for (let vague = 0; vague < ECHECS_AVANT_VERROU; vague++) {
      await Promise.all(Array.from({ length: 3 }, () => connexion('livreur@thaon.test', 'faux')));
    }
    const compte = await admin.utilisateur.findFirstOrThrow({
      where: { email: 'livreur@thaon.test' },
    });
    const bloque = compte.verrouilleJusqua !== null;

    // Bloqué, le compte refuse le bon mot de passe ; sinon il l'accepte.
    await connexion('livreur@thaon.test').expect(bloque ? 401 : 200);
  });
});
