import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { jetonCsrf } from './csrf.js';
import { admin, appDeTest, preparerJeu, prismaApi } from './jeu-de-test.js';

const sansDemo = appDeTest();
const avecDemo = appDeTest({ accesDemo: true });

beforeEach(preparerJeu);
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

function cookieDe(reponse: request.Response): string {
  const cookies = reponse.headers['set-cookie'] as unknown as string[];
  return cookies.find((c) => c.startsWith(`${NOM_COOKIE}=`))!.split(';')[0]!;
}

describe('Accès de démonstration', () => {
  it("n'existe pas tant qu'il n'est pas activé", async () => {
    await request(sansDemo).get('/api/v1/auth/demo').set('X-Jardin', 'thaon').expect(404);
    const { jeton, cookie } = await jetonCsrf(sansDemo);
    await request(sansDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .set({ Cookie: cookie, 'X-CSRF-Token': jeton })
      .send({ role: 'direction' })
      .expect(404);
    expect(await admin.session.count()).toBe(0);
  });

  it('liste les rôles qui ont un compte dans le jardin', async () => {
    const reponse = await request(avecDemo)
      .get('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .expect(200);

    expect(reponse.body.donnees.roles).toEqual([
      'direction',
      'salarie',
      'benevole',
      'livreur',
      'adherent',
    ]);
  });

  it('ouvre une vraie session du rôle demandé, sans mot de passe', async () => {
    const reponse = await request(avecDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .send({ role: 'livreur' })
      .expect(200);

    expect(reponse.body.donnees).toMatchObject({ role: 'livreur', jardin: { slug: 'thaon' } });
    const moi = await request(avecDemo)
      .get('/api/v1/auth/moi')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieDe(reponse))
      .expect(200);
    expect(moi.body.donnees.email).toBe('livreur@thaon.test');
  });

  it("garde le contrôle des rôles de l'API", async () => {
    const reponse = await request(avecDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .send({ role: 'adherent' })
      .expect(200);

    await request(avecDemo)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieDe(reponse))
      .expect(403);
  });

  it('reste dans le jardin de la requête', async () => {
    const reponse = await request(avecDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'angers')
      .send({ role: 'direction' })
      .expect(200);

    expect(reponse.body.donnees.email).toBe('direction@angers.test');
    await request(avecDemo)
      .get('/api/v1/auth/moi')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieDe(reponse))
      .expect(401);
  });

  it("n'ouvre jamais un vrai compte, seulement les comptes fictifs en .test", async () => {
    await admin.utilisateur.updateMany({
      where: { email: 'livreur@thaon.test' },
      data: { email: 'livreur@jardin-thaon.fr' },
    });

    await request(avecDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .send({ role: 'livreur' })
      .expect(404);
    const roles = await request(avecDemo)
      .get('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .expect(200);
    expect(roles.body.donnees.roles).not.toContain('livreur');
    expect(await admin.session.count()).toBe(0);
  });

  it('refuse un rôle inconnu', async () => {
    const reponse = await request(avecDemo)
      .post('/api/v1/auth/demo')
      .set('X-Jardin', 'thaon')
      .send({ role: 'superadmin' })
      .expect(400);

    expect(reponse.body.erreur.code).toBeDefined();
  });
});
