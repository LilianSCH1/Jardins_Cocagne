import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { JardinPublic, Reponse } from '@cocagne/shared';
import { catchError, map, of } from 'rxjs';

/** État de la fiche du jardin chargée depuis l'API. */
export type EtatJardin =
  | { readonly etat: 'chargement' }
  | { readonly etat: 'pret'; readonly jardin: JardinPublic }
  | { readonly etat: 'erreur' };

/**
 * Fiche publique du jardin consulté, lue dans l'API.
 *
 * Le jardin est fixé à Thaon tant que la résolution par sous-domaine n'existe pas
 * (phase 1).
 */
@Injectable({ providedIn: 'root' })
export class JardinService {
  private readonly http = inject(HttpClient);

  readonly fiche = toSignal(
    this.http.get<Reponse<JardinPublic>>('/api/v1/jardins/thaon').pipe(
      map((reponse): EtatJardin => ({ etat: 'pret', jardin: reponse.donnees })),
      catchError(() => of<EtatJardin>({ etat: 'erreur' })),
    ),
    { initialValue: { etat: 'chargement' } as EtatJardin },
  );
}
