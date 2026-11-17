import { Component, computed, inject } from '@angular/core';

import { SessionService } from '../../core/session';

@Component({
  selector: 'app-adherent',
  templateUrl: './adherent.html',
  styleUrl: './adherent.scss',
})
export class Adherent {
  private readonly session = inject(SessionService);

  protected readonly estAdherent = computed(() => this.session.role() === 'adherent');
}
