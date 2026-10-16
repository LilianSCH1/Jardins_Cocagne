import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterOutlet } from '@angular/router';
import { map } from 'rxjs';

import { Sidebar } from './layout/sidebar/sidebar';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatSidenavModule, MatToolbarModule, MatButtonModule, MatIconModule, Sidebar],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  /** Sur téléphone, le menu se replie et s'ouvre par-dessus la page. */
  protected readonly estMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 720px)')
      .pipe(map((etat) => etat.matches)),
    { initialValue: false },
  );

  protected readonly modeMenu = computed(() => (this.estMobile() ? 'over' : 'side'));
}
