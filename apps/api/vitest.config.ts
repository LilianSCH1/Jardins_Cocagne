import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// En local, les adresses viennent de apps/api/.env ; en CI, de l'environnement du job.
if (existsSync('.env')) process.loadEnvFile('.env');

/**
 * Les tests tournent sur une base à part (DATABASE_URL_TEST), qu'ils vident et
 * remplissent librement, jamais sur la base de développement.
 */
const baseDeTest = process.env['DATABASE_URL_TEST'];
if (!baseDeTest) {
  throw new Error('DATABASE_URL_TEST manquante : voir apps/api/.env.example.');
}

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    env: { NODE_ENV: 'test', DATABASE_URL: baseDeTest },
    globalSetup: ['tests/preparer-base.ts'],
    // Les fichiers de test partagent la même base : un à la fois.
    fileParallelism: false,
  },
});
