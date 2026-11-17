import { Component, computed, inject } from '@angular/core';

import { JardinService } from '../../core/jardin.service';

@Component({
  selector: 'app-a_propos',
  templateUrl: './a_propos.html',
  styleUrl: './a_propos.scss',
})
export class APropos {
  private readonly fiche = inject(JardinService).fiche;

  protected readonly etat = computed(() => this.fiche().etat);
  protected readonly jardin = computed(() => {
    const fiche = this.fiche();
    return fiche.etat === 'pret' ? fiche.jardin : null;
  });
}
