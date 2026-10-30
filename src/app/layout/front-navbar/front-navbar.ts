import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';

import { entreesFront } from '../../core/navigation';
import { GardenBackground } from './garden-background/garden-background';
import { SessionService, type Role } from '../../core/session';

/**
 * Menu vertical du front office.
 *
 * Le contenu s'adapte au visiteur et à l'adhérent. La barre reste fixe et prend toute
 * la hauteur de l'écran ; sur téléphone, elle devient un tiroir.
 */
@Component({
  selector: 'app-front-navbar',
  imports: [RouterLink, RouterLinkActive, MatIconModule, MatMenuModule, GardenBackground],
  templateUrl: './front-navbar.html',
  styleUrl: './front-navbar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'fermer()',
  },
})
export class FrontNavbar {
  protected readonly session = inject(SessionService);
  private readonly routeur = inject(Router);

  protected readonly liens = computed(() => entreesFront(this.session.role()));
  protected readonly estVisiteur = computed(() => this.session.role() === 'visiteur');
  protected readonly ouvert = signal(false);

  protected readonly initiale = computed(() => {
    const prenom = this.session.etiquette().split(' ')[0] ?? '';
    return prenom ? prenom.charAt(0).toUpperCase() : '';
  });

  constructor() {
    this.routeur.events
      .pipe(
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

  protected seConnecter(): void {
    this.session.definirRole('adherent');
    this.fermer();
    void this.routeur.navigateByUrl(this.session.accueil());
  }

  protected seDeconnecter(): void {
    this.session.definirRole('visiteur');
    this.fermer();
    void this.routeur.navigateByUrl(this.session.accueil());
  }

  protected choisirRole(role: Role): void {
    this.session.definirRole(role);
    this.fermer();
    void this.routeur.navigateByUrl(this.session.accueil());
  }

  protected estMobile(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(max-width: 900px)').matches;
  }
}
