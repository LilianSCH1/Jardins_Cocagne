import { execFileSync } from 'node:child_process';

/** Applique les migrations sur la base de test avant le premier test. */
export default function preparerBase(): void {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: process.env['DATABASE_URL_TEST'] },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}
