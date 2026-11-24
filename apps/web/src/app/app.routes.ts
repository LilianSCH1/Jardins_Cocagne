import { type Route, type Routes } from '@angular/router';

import { rolesAutorises } from './core/navigation';
import { roleGuard } from './core/role.guard';

/**
 * Écran encore à construire.
 *
 * La route reprend les rôles de son entrée de menu (`rolesAutorises`), donc menu et
 * garde restent d'accord. Remplacer `loadComponent` par le vrai composant suffit.
 */
function ecran(chemin: string, titre: string): Route {
  return {
    path: chemin.replace(/^\//, ''),
    title: `${titre} · Jardins de Cocagne`,
    canActivate: [roleGuard],
    data: { titre, roles: rolesAutorises(chemin) },
    loadComponent: () => import('./pages/placeholder').then((module) => module.Placeholder),
  };
}

function gestion(chemin: string, titre: string, composant: () => Promise<unknown>): Route {
  return {
    path: chemin.replace(/^\//, ''),
    title: `${titre} · Jardins de Cocagne`,
    canActivate: [roleGuard],
    data: { titre, roles: rolesAutorises(chemin) },
    loadComponent: composant as Route['loadComponent'],
  };
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'a_propos' },

  {
    path: 'a_propos',
    title: 'À propos · Jardins de Cocagne',
    loadComponent: () => import('./pages/a_propos/a_propos').then((module) => module.APropos),
  },
  {
    path: 'connexion',
    title: 'Connexion · Jardins de Cocagne',
    loadComponent: () => import('./pages/connexion/connexion').then((module) => module.Connexion),
  },
  {
    path: 'carte',
    title: 'Points de dépôt · Jardins de Cocagne',
    loadComponent: () => import('./pages/carte/carte').then((module) => module.Carte),
  },
  {
    path: 'abonnements',
    title: 'Abonnements · Jardins de Cocagne',
    loadComponent: () =>
      import('./pages/abonnements/abonnements').then((module) => module.Abonnements),
  },
  {
    path: 'adherent',
    title: 'Espace adhérent · Jardins de Cocagne',
    loadComponent: () => import('./pages/adherent/adherent').then((module) => module.Adherent),
  },
  {
    path: 'calendrier',
    title: 'Mes livraisons · Jardins de Cocagne',
    loadComponent: () => import('./pages/calendrier/calendrier').then((module) => module.Calendrier),
  },
  {
    path: 'panier',
    title: 'Mon panier · Jardins de Cocagne',
    loadComponent: () => import('./pages/panier/panier').then((module) => module.Panier),
  },

  ecran('/gestion', 'Accueil'),
  gestion('/gestion/adherents', 'Adhérents', () =>
    import('./pages/gestion/adherents').then((module) => module.GestionAdherents)),
  gestion('/gestion/abonnements', 'Abonnements', () =>
    import('./pages/gestion/abonnements').then((module) => module.GestionAbonnements)),
  gestion('/gestion/depots', 'Dépôts', () =>
    import('./pages/gestion/depots-tournees').then((module) => module.GestionDepotsTournees)),
  gestion('/gestion/tournees', 'Tournées', () =>
    import('./pages/gestion/depots-tournees').then((module) => module.GestionDepotsTournees)),
  gestion('/gestion/calendrier', 'Calendrier', () =>
    import('./pages/gestion/calendrier').then((module) => module.GestionCalendrier)),
  ecran('/gestion/reglements', 'Règlements'),
  gestion('/gestion/reglages', 'Réglages', () =>
    import('./pages/gestion/reglages').then((module) => module.Reglages)),
  ecran('/tournee', 'Ma tournée'),
  ecran('/factures', 'Mes factures'),
  ecran('/api', 'Documentation API'),

  { path: '**', redirectTo: 'a_propos' },
];
