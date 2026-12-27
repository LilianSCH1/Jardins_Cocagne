import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';

import { menuDe } from '../../core/navigation';
import { ROLES_A_VISITER, SessionService, libelleRole, type Role } from '../../core/session';

/** Barre du haut : marque et menu du compte, qui change d'utilisateur sans mot de passe. */
@Component({
  selector: 'app-topbar',
  imports: [RouterLink, MatIconModule, MatMenuModule],
  templateUrl: './topbar.html',
  styleUrl: './topbar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Topbar {
  protected readonly session = inject(SessionService);
  private readonly routeur = inject(Router);

  protected readonly menu = computed(() => menuDe(this.session.role()));
  protected readonly estAdherent = computed(() => this.session.role() === 'adherent');
  protected readonly initiale = computed(() => {
    const prenom = this.session.utilisateur()?.prenom ?? '';
    return prenom ? prenom.charAt(0).toUpperCase() : '';
  });

  protected readonly roles = ROLES_A_VISITER;
  protected readonly libelleRole = libelleRole;

  protected async changer(role: Role): Promise<void> {
    await this.session.changer(role);
    await this.routeur.navigateByUrl(this.session.accueil());
  }
}
