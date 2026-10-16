import { Injectable, signal } from '@angular/core';

/**
 * État de l'utilisateur côté front office.
 * Provisoire : sera alimenté par l'authentification quand l'API existera.
 */
@Injectable({ providedIn: 'root' })
export class AdherentService {
  readonly estAdherent = signal(false);
}
