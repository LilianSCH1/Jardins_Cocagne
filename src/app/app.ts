import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { SessionService } from './core/session';
import { FrontNavbar } from './layout/front-navbar/front-navbar';
import { Sidebar } from './layout/sidebar/sidebar';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, FrontNavbar],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly session = inject(SessionService);

  protected readonly estFront = computed(() => {
    const role = this.session.role();
    return role === 'visiteur' || role === 'adherent';
  });
}
