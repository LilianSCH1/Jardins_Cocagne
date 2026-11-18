import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NOM_COOKIE } from '../src/auth.js';
import { dansJardin, verifierCompteBase } from '../src/contexte.js';
import {
  MOT_DE_PASSE,
  admin,
  appDeTest,
  preparerJeu,
  prismaApi,
  type JeuDeTest,
} from './jeu-de-test.js';

/**
 * Isolation des jardins : Thaon ne peut ni lire ni écrire les données d'Angers.
 *
 * Vérifiée à deux niveaux : par l'API (ce que voit un utilisateur), et directement
 * en base avec le compte de l'API, pour prouver que la protection tient même si
 * une requête oublie de filtrer sur le jardin.
 */
const app = appDeTest();
let jeu: JeuDeTest;
let cookieThaon: string;

beforeAll(async () => {
  jeu = await preparerJeu();
  const reponse = await request(app)
    .post('/api/v1/auth/connexion')
    .set('X-Jardin', 'thaon')
    .send({ email: 'direction@thaon.test', motDePasse: MOT_DE_PASSE })
    .expect(200);
  cookieThaon = (reponse.headers['set-cookie'] as unknown as string[])
    .find((c) => c.startsWith(`${NOM_COOKIE}=`))!
    .split(';')[0]!;
});
afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

describe("Par l'API", () => {
  it('la direction de Thaon ne voit que les adhérents de Thaon', async () => {
    const reponse = await request(app)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .expect(200);

    expect(reponse.body.donnees.map((a: { id: string }) => a.id).sort()).toEqual(
      [...jeu.thaon.adherents].sort(),
    );
  });

  it("Thaon ne peut pas lire un adhérent d'Angers, même en connaissant son identifiant", async () => {
    const reponse = await request(app)
      .get(`/api/v1/adherents/${jeu.angers.adherents[0]}`)
      .set('X-Jardin', 'thaon')
      .set('Cookie', cookieThaon)
      .expect(404);

    expect(reponse.body.erreur.code).toBe('introuvable');
  });

  it("une session de Thaon n'ouvre rien à Angers", async () => {
    await request(app)
      .get('/api/v1/adherents')
      .set('X-Jardin', 'angers')
      .set('Cookie', cookieThaon)
      .expect(401);
  });

  it('un compte de Thaon ne peut pas se connecter à Angers', async () => {
    await request(app)
      .post('/api/v1/auth/connexion')
      .set('X-Jardin', 'angers')
      .send({ email: 'direction@thaon.test', motDePasse: MOT_DE_PASSE })
      .expect(401);
  });
});

describe('En base, avec le compte de l’API (RLS)', () => {
  it('ne renvoie aucune ligne d’Angers dans le contexte de Thaon, même sans filtre', async () => {
    const lignes = await dansJardin(prismaApi, jeu.thaon.id, (tx) =>
      tx.adherent.findMany({ where: { jardinId: jeu.angers.id } }),
    );

    expect(lignes).toEqual([]);
  });

  it('ne renvoie aucune ligne sans jardin fixé', async () => {
    expect(await prismaApi.adherent.count()).toBe(0);
    expect(await prismaApi.utilisateur.count()).toBe(0);
  });

  it("refuse d'écrire une ligne d'Angers dans le contexte de Thaon", async () => {
    await expect(
      dansJardin(prismaApi, jeu.thaon.id, (tx) =>
        tx.adherent.create({
          data: {
            jardinId: jeu.angers.id,
            nom: 'Intrus',
            prenom: 'Test',
            codePostal: '49000',
            ville: 'Angers',
          },
        }),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("ne modifie pas les lignes d'Angers dans le contexte de Thaon", async () => {
    const modifiees = await dansJardin(prismaApi, jeu.thaon.id, (tx) =>
      tx.adherent.updateMany({ where: { jardinId: jeu.angers.id }, data: { nom: 'Modifié' } }),
    );

    expect(modifiees.count).toBe(0);
    expect(await admin.adherent.count({ where: { nom: 'Modifié' } })).toBe(0);
  });

  it("refuse qu'une ligne de Thaon référence un dépôt d'Angers", async () => {
    await expect(
      dansJardin(prismaApi, jeu.thaon.id, async (tx) => {
        const tournee = await tx.tournee.create({
          data: { jardinId: jeu.thaon.id, nom: 'Tournée test', jourSemaine: 2 },
        });
        await tx.arretTournee.create({
          data: {
            jardinId: jeu.thaon.id,
            tourneeId: tournee.id,
            depotId: jeu.angers.depot,
            ordre: 1,
          },
        });
      }),
    ).rejects.toThrow(/Foreign key constraint/i);
  });

  it("n'autorise pas l'API à modifier la liste des jardins", async () => {
    await expect(prismaApi.jardin.deleteMany()).rejects.toThrow(/permission denied/i);
  });
});

describe('Compte de connexion', () => {
  it('accepte cocagne_api, soumis à RLS', async () => {
    await expect(verifierCompteBase(prismaApi)).resolves.toBeUndefined();
  });

  it('refuse un compte qui échappe à RLS', async () => {
    await expect(verifierCompteBase(admin)).rejects.toThrow(/échappe à l'isolation/);
  });
});
