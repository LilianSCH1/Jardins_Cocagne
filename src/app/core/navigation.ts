import type { Role } from './session';

/** Entrée du menu. */
export interface Entree {
  readonly chemin: string;
  readonly libelle: string;
  /** Nom d'icône Material Symbols. */
  readonly icone: string;
  /** Rôles qui voient l'entrée et qui peuvent ouvrir l'écran correspondant. */
  readonly roles: readonly Role[];
}

/** Support de la proposition technique, page 10, et ses entrées. */
export interface Section {
  readonly titre: string;
  readonly entrees: readonly Entree[];
}

const EQUIPE: readonly Role[] = ['benevole', 'salarie', 'direction'];
const EQUIPE_RESEAU: readonly Role[] = ['benevole', 'salarie', 'direction', 'reseau'];
const ENCADREMENT: readonly Role[] = ['salarie', 'direction'];

/**
 * Menu du front office, découpé par support (proposition technique, page 10).
 *
 * Les entrées de la section Gestion reprennent la maquette page 11 ; les rôles de
 * chaque entrée viennent de la table des droits page 14, complétée par la note
 * « un bénévole ne voit pas Règlements ».
 */
export const SECTIONS: readonly Section[] = [
  {
    titre: 'Gestion',
    entrees: [
      { chemin: '/gestion', libelle: 'Accueil', icone: 'home', roles: EQUIPE_RESEAU },
      { chemin: '/gestion/adherents', libelle: 'Adhérents', icone: 'group', roles: ENCADREMENT },
      { chemin: '/gestion/abonnements', libelle: 'Abonnements', icone: 'eco', roles: ENCADREMENT },
      { chemin: '/gestion/depots', libelle: 'Dépôts', icone: 'storefront', roles: ENCADREMENT },
      { chemin: '/gestion/tournees', libelle: 'Tournées', icone: 'local_shipping', roles: EQUIPE },
      { chemin: '/gestion/calendrier', libelle: 'Calendrier', icone: 'calendar_month', roles: EQUIPE },
      { chemin: '/gestion/reglements', libelle: 'Règlements', icone: 'payments', roles: ENCADREMENT },
      { chemin: '/gestion/reglages', libelle: 'Réglages', icone: 'settings', roles: ['direction'] },
    ],
  },
  {
    titre: 'Espace adhérent',
    entrees: [
      { chemin: '/a_propos', libelle: 'À propos', icone: 'info', roles: ['visiteur'] },
      { chemin: '/carte', libelle: 'Points de dépôt', icone: 'map', roles: ['visiteur'] },
      { chemin: '/abonnements', libelle: 'Abonnements', icone: 'eco', roles: ['visiteur'] },
      { chemin: '/adherent', libelle: 'Devenir adhérent', icone: 'person_add', roles: ['visiteur'] },
      { chemin: '/adherent', libelle: 'Mon espace', icone: 'person', roles: ['adherent'] },
      { chemin: '/panier', libelle: 'Mon panier', icone: 'shopping_basket', roles: ['adherent'] },
      { chemin: '/calendrier', libelle: 'Mes livraisons', icone: 'event_available', roles: ['adherent'] },
      { chemin: '/factures', libelle: 'Mes factures', icone: 'receipt_long', roles: ['adherent'] },
    ],
  },
  {
    titre: 'Appli livreur',
    entrees: [
      { chemin: '/tournee', libelle: 'Ma tournée', icone: 'route', roles: ['livreur'] },
    ],
  },
  {
    titre: 'API',
    entrees: [{ chemin: '/api', libelle: 'Documentation API', icone: 'api', roles: ['partenaire'] }],
  },
];

/** Titres propres au front office ; les autres rôles lisent celui de leur section. */
const TITRES_MENU: Partial<Readonly<Record<Role, string>>> = {
  visiteur: 'Découvrir',
  adherent: 'Mon espace',
};

/**
 * Menu d'un rôle : le titre affiché au-dessus des liens et les entrées visibles.
 *
 * `SECTIONS` reste la source unique : le menu, les routes et la garde lisent les mêmes
 * entrées.
 */
export function menuDe(role: Role): Section {
  const sections = SECTIONS.map((section) => ({
    titre: section.titre,
    entrees: section.entrees.filter((entree) => entree.roles.includes(role)),
  })).filter((section) => section.entrees.length > 0);

  return {
    titre: TITRES_MENU[role] ?? sections[0]?.titre ?? '',
    entrees: sections.flatMap((section) => section.entrees),
  };
}

/**
 * Rôles autorisés pour un chemin, réunis depuis les entrées de menu déclarées dessus.
 *
 * C'est la seule source : une entrée de menu et la garde de sa route ne peuvent pas
 * diverger, et un chemin absent du menu n'autorise personne.
 */
export function rolesAutorises(chemin: string): readonly Role[] {
  const entrees = SECTIONS.flatMap((section) => section.entrees).filter(
    (entree) => entree.chemin === chemin,
  );
  return [...new Set(entrees.flatMap((entree) => entree.roles))];
}
