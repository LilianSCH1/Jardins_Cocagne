import { HttpClient, type HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import type { Reponse } from '@cocagne/shared';
import { firstValueFrom, from, switchMap } from 'rxjs';

const METHODES_MUTANTES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Jeton CSRF same-origin, mémorisé pour la durée de l'onglet. */
@Injectable({ providedIn: 'root' })
export class CsrfService {
  private readonly http = inject(HttpClient);
  private readonly jetonInterne = signal<string | null>(null);

  async assurer(): Promise<string> {
    if (!this.jetonInterne()) {
      try {
        const reponse = await firstValueFrom(
          this.http.get<Reponse<{ jeton: string }>>('/api/v1/auth/csrf'),
        );
        this.jetonInterne.set(reponse.donnees.jeton);
      } catch {
        this.jetonInterne.set(null);
      }
    }
    return this.jetonInterne() ?? '';
  }
}

/** Ajoute l'en-tête attendu par le double-submit cookie à chaque écriture. */
export const csrfInterceptor: HttpInterceptorFn = (requete, suivant) => {
  if (!METHODES_MUTANTES.has(requete.method) || requete.url.endsWith('/auth/csrf')) {
    return suivant(requete);
  }
  return from(inject(CsrfService).assurer()).pipe(
    switchMap((jeton) =>
      suivant(jeton ? requete.clone({ setHeaders: { 'X-CSRF-Token': jeton } }) : requete),
    ),
  );
};
