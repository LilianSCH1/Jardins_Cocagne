import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';

import { menuDe } from '../../core/navigation';
import { SessionService } from '../../core/session';

/**
 * Menu flottant, le même pour tous les rôles ; seules ses entrées changent.
 *
 * Sur grand écran, c'est un panneau de verre posé sur le jardin ; sur téléphone,
 * un tiroir ouvert par le bouton en haut à gauche.
 */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'fermer()',
  },
})
export class Navbar {
  protected readonly session = inject(SessionService);

  protected readonly menu = computed(() => menuDe(this.session.role()));
  protected readonly estVisiteur = computed(() => this.session.role() === 'visiteur');
  protected readonly ouvert = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(
        filter((evenement) => evenement instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.ouvert.set(false));
  }

  protected basculer(): void {
    this.ouvert.update((ouvert) => !ouvert);
  }

  protected fermer(): void {
    this.ouvert.set(false);
  }

  protected estMobile(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(max-width: 900px)').matches;
  }
}
