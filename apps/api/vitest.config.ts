import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

import { urlApi } from './src/outils/base.js';

// En local, les adresses viennent de apps/api/.env ; en CI, de l'environnement du job.
if (existsSync('.env')) process.loadEnvFile('.env');

/**
 * Les tests tournent sur une base à part (DATABASE_URL_TEST, compte propriétaire),
 * qu'ils vident et remplissent librement, jamais sur la base de développement.
 * L'application testée s'y connecte avec le compte cocagne_api, soumis à RLS.
 */
const baseDeTest = process.env['DATABASE_URL_TEST'];
const motDePasseApi = process.env['APP_DB_PASSWORD'];
if (!baseDeTest || !motDePasseApi || !process.env['TEST_MOT_DE_PASSE']) {
  throw new Error(
    'DATABASE_URL_TEST, APP_DB_PASSWORD et TEST_MOT_DE_PASSE sont requises : voir apps/api/.env.example.',
  );
}

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL_ADMIN: baseDeTest,
      DATABASE_URL: urlApi(baseDeTest, motDePasseApi),
    },
    globalSetup: ['tests/preparer-base.ts'],
    // Les fichiers de test partagent la même base : un à la fois.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
