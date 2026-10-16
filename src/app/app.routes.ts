import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'a_propos' },
  {
    path: 'a_propos',
    title: 'À propos · Jardins de Cocagne',
    loadComponent: () => import('./pages/a_propos/a_propos').then((m) => m.APropos),
  },
  {
    path: 'calendrier',
    title: 'Calendrier des saisons · Jardins de Cocagne',
    loadComponent: () => import('./pages/calendrier/calendrier').then((m) => m.Calendrier),
  },
  {
    path: 'carte',
    title: 'Points de dépôt · Jardins de Cocagne',
    loadComponent: () => import('./pages/carte/carte').then((m) => m.Carte),
  },
  {
    path: 'abonnements',
    title: 'Abonnements · Jardins de Cocagne',
    loadComponent: () => import('./pages/abonnements/abonnements').then((m) => m.Abonnements),
  },
  {
    path: 'adherent',
    title: 'Espace adhérent · Jardins de Cocagne',
    loadComponent: () => import('./pages/adherent/adherent').then((m) => m.Adherent),
  },
  {
    path: 'panier',
    title: 'Mon panier · Jardins de Cocagne',
    loadComponent: () => import('./pages/panier/panier').then((m) => m.Panier),
  },
  { path: '**', redirectTo: 'calendrier' },
];
