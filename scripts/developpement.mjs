#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const processus = [
  spawn(npm, ['run', 'dev:api'], { cwd: racine, stdio: 'inherit' }),
  spawn(npm, ['start'], { cwd: racine, stdio: 'inherit' }),
];

let arretEnCours = false;
function arreter(code = 0) {
  if (arretEnCours) return;
  arretEnCours = true;
  for (const processusEnfant of processus) {
    if (!processusEnfant.killed) processusEnfant.kill('SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => arreter(0));
process.on('SIGTERM', () => arreter(0));
for (const processusEnfant of processus) {
  processusEnfant.on('exit', (code) => {
    if (!arretEnCours) arreter(code ?? 1);
  });
  processusEnfant.on('error', () => arreter(1));
}
