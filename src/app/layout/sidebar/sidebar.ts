import { Component, computed, inject, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AdherentService } from '../../core/adherent';

interface LienMenu {
  chemin: string;
  libelle: string;
  /** Nom d'icône Material Symbols */
  icone: string;
}

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, MatListModule, MatIconModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  protected readonly adherent = inject(AdherentService);

  /** Émis à chaque clic sur un lien, pour refermer le menu sur téléphone. */
  readonly navigation = output<void>();

  /** Liste des liens du menu. */
  protected readonly liens = computed<LienMenu[]>(() => [
    { chemin: '/a_propos', libelle: 'À propos', icone: 'info' },
    { chemin: '/calendrier', libelle: 'Calendrier', icone: 'calendar_month' },
    { chemin: '/carte', libelle: 'Points de dépôt', icone: 'location_on' },
    { chemin: '/abonnements', libelle: 'Abonnements', icone: 'eco' },
    {
      chemin: '/adherent',
      libelle: this.adherent.estAdherent() ? 'Mon espace adhérent' : 'Devenir adhérent',
      icone: 'person',
    },
  ]);
}
