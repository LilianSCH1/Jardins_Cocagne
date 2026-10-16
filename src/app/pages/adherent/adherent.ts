import { Component, inject } from '@angular/core';

import { AdherentService } from '../../core/adherent';

@Component({
  selector: 'app-adherent',
  template: `
    <section class="page">
      @if (adherent.estAdherent()) {
        <h1>Mon espace adhérent</h1>
      } @else {
        <h1>Devenir adhérent</h1>
      }
    </section>
  `,
})
export class Adherent {
  protected readonly adherent = inject(AdherentService);
}
