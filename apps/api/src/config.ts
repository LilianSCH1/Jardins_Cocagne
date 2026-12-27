import { z } from 'zod';

/**
 * Configuration lue dans les variables d'environnement et validée au démarrage :
 * une valeur absente ou mal formée arrête le serveur avec un message clair.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Jardin servi sans sous-domaine ni en-tête X-Jardin ; à laisser vide en production. */
  JARDIN_PAR_DEFAUT: z.string().optional(),
  /** Tentatives de connexion par adresse IP et par quart d'heure. */
  LIMITE_CONNEXIONS: z.coerce.number().int().min(1).default(10),
  /** Inscriptions en ligne par adresse IP et par heure. */
  LIMITE_INSCRIPTIONS: z.coerce.number().int().min(1).default(5),
  /**
   * Accès de démonstration sans mot de passe, pour les rendus notés (true/false).
   * L'enseignant doit pouvoir ouvrir chaque module sans identifiants.
   */
  ACCES_DEMO: z.stringbool().default(false),
  /** File des e-mails (BullMQ). Absente : les e-mails attendent en base. */
  REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
  NIVEAU_LOG: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

export type Config = z.infer<typeof schema>;

export function lireConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const resultat = schema.safeParse(env);
  if (!resultat.success) {
    const lignes = resultat.error.issues.map((i) => `  - ${i.path.join('.')} : ${i.message}`);
    throw new Error(`Configuration invalide :\n${lignes.join('\n')}`);
  }
  return resultat.data;
}
