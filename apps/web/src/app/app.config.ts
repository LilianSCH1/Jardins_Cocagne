import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { MatIconRegistry } from '@angular/material/icon';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { csrfInterceptor } from './core/csrf';
import { routes } from './app.routes';
import { SessionService } from './core/session';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([csrfInterceptor])),
    /**
     * Les <mat-icon> utilisent la police Material Symbols, dont le trait est plus fin
     * que celui de Material Icons.
     */
    provideAppInitializer(() => {
      inject(MatIconRegistry).setDefaultFontSetClass('material-symbols-outlined');
    }),
    /** Session lue avant le premier écran, pour que les gardes connaissent le rôle. */
    provideAppInitializer(() => inject(SessionService).charger()),
  ],
};
