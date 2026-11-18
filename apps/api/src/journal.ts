import { pino, type DestinationStream, type Logger, type LoggerOptions } from 'pino';

/**
 * En-têtes jamais écrits dans les journaux : le cookie de session et l'autorisation
 * donnent accès au compte de la personne.
 */
export const CHAMPS_MASQUES = [
  'req.headers.cookie',
  'req.headers.authorization',
  'res.headers["set-cookie"]',
];

export function creerJournal(
  options: { niveau: LoggerOptions['level']; lisible?: boolean },
  destination?: DestinationStream,
): Logger {
  const reglages: LoggerOptions = {
    level: options.niveau,
    redact: { paths: CHAMPS_MASQUES, censor: '[masqué]' },
    ...(options.lisible ? { transport: { target: 'pino-pretty' } } : {}),
  };
  return destination ? pino(reglages, destination) : pino(reglages);
}
