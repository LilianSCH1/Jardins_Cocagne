import { migrer } from '../src/outils/base.js';

/** Applique les migrations sur la base de test et crée le compte de l'API. */
export default async function preparerBase(): Promise<void> {
  await migrer(process.env['DATABASE_URL_TEST']!, process.env['APP_DB_PASSWORD']!);
}
