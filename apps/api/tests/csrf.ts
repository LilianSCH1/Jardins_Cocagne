import type { Express } from 'express';
import request from 'supertest';

/** Récupère un jeton CSRF et le cookie qui doit accompagner l'en-tête. */
export async function jetonCsrf(
  app: Express,
  jardin = 'thaon',
): Promise<{ jeton: string; cookie: string }> {
  const reponse = await request(app).get('/api/v1/auth/csrf').set('X-Jardin', jardin).expect(200);
  const cookie = (reponse.headers['set-cookie'] as unknown as string[])
    .find((valeur) => valeur.startsWith('cocagne_csrf='))!
    .split(';')[0]!;
  return { jeton: reponse.body.donnees.jeton, cookie };
}
