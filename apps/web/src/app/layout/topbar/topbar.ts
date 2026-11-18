import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';

import { menuDe } from '../../core/navigation';
import { SessionService, libelleRole, type Role } from '../../core/session';

/**
 * Barre du haut : marque et compte de la personne connectée.
 *
 * En démonstration (rendus notés), la connexion disparaît : un menu « Voir en tant
 * que » passe d'un rôle à l'autre sans mot de passe.
 */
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
  protected readonly estVisiteur = computed(() => this.session.role() === 'visiteur');
  protected readonly estAdherent = computed(() => this.session.role() === 'adherent');
  protected readonly initiale = computed(() => {
    const prenom = this.session.utilisateur()?.prenom ?? '';
    return prenom ? prenom.charAt(0).toUpperCase() : '';
  });

  protected readonly libelleRole = libelleRole;

  protected async voirEnTantQue(role: Role): Promise<void> {
    if (await this.session.essayer(role)) {
      await this.routeur.navigateByUrl(this.session.accueil());
    }
  }

  protected async seDeconnecter(): Promise<void> {
    await this.session.deconnecter();
    await this.routeur.navigateByUrl(this.session.accueil());
  }
}
