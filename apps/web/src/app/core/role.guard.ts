import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import type { Role } from './session';
import { SessionService } from './session';

/**
 * Réserve un écran aux rôles portés par les données de route.
 *
 * Le menu masque les entrées interdites, mais masquer ne protège pas : cette garde
 * est le contrôle réel côté application. Le contrôle qui fait foi reste celui de
 * l'API (proposition technique, page 26).
 */
export const roleGuard: CanActivateFn = async (route) => {
  const roles = route.data['roles'] as readonly Role[] | undefined;
  if (!roles) {
    return true;
  }

  const session = inject(SessionService);
  const router = inject(Router);
  await session.attendre();
  return roles.includes(session.role()) ? true : router.createUrlTree([session.accueil()]);
};
