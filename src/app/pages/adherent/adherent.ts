import { Component, inject } from '@angular/core';

import { AdherentService } from '../../core/adherent';

@Component({
  selector: 'app-adherent',
  templateUrl: './adherent.html',
  styleUrl: './adherent.scss',
})
export class Adherent {
  protected readonly adherent = inject(AdherentService);
}
