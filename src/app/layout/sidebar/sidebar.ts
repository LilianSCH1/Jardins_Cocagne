import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';

import { indiceActif, lignesDe } from '../../core/navigation';
import { SessionService, type Role } from '../../core/session';

/** Écrasement de la pastille pendant son déplacement : l'effet « gooey » de la référence. */
const FRAPPE: Keyframe[] = [
  { transform: 'scale(1, 1)' },
  { transform: 'scale(0.5, 1.5)' },
  { transform: 'scale(1, 1)' },
];

const DUREE = 250;

/** Le réglage système « réduire les animations » prime sur l'effet. */
function anime(): boolean {
  return typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, MatIconModule, MatMenuModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  protected readonly session = inject(SessionService);
  private readonly routeur = inject(Router);

  private readonly url = toSignal(
    this.routeur.events.pipe(
      filter((evenement) => evenement instanceof NavigationEnd),
      map(() => this.routeur.url),
    ),
    { initialValue: this.routeur.url },
  );

  /** Entrées du rôle actif, à plat, groupes marqués. */
  protected readonly lignes = computed(() => lignesDe(this.session.role()));

  protected readonly entrees = computed(() => this.lignes().map((ligne) => ligne.entree));

  /** Page courante, sur laquelle la pastille revient quand rien n'est survolé. */
  protected readonly indiceActif = computed(() => indiceActif(this.url(), this.entrees()));

  private readonly survol = signal<number | null>(null);

  /** Position de la pastille : l'entrée survolée, sinon la page courante. */
  protected readonly indice = computed(() => this.survol() ?? this.indiceActif());

  private readonly pilule = viewChild<ElementRef<HTMLElement>>('pilule');

  constructor() {
    effect(() => {
      const rang = this.indice();
      const noeud = this.pilule()?.nativeElement;
      if (rang < 0 || !noeud || typeof noeud.animate !== 'function' || !anime()) {
        return;
      }
      noeud.animate(FRAPPE, { duration: DUREE, easing: 'ease-in-out' });
    });
  }

  protected survoler(rang: number | null): void {
    this.survol.set(rang);
  }

  protected choisirRole(role: Role): void {
    this.session.definirRole(role);
    void this.routeur.navigateByUrl(this.session.accueil());
  }
}
