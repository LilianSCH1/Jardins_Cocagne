import { Injectable, computed, signal } from '@angular/core';

/** Rôles de la proposition technique, page 14, plus le visiteur non connecté. */
export type Role =
  | 'visiteur'
  | 'adherent'
  | 'livreur'
  | 'benevole'
  | 'salarie'
  | 'direction'
  | 'reseau'
  | 'partenaire';

/** Identité affichée dans l'en-tête pour un rôle. */
export interface Identite {
  /** Prénom de la personne simulée ; vide si le rôle n'est pas nommé dans la maquette. */
  readonly nom: string;
  /** Libellé du rôle, affiché entre parenthèses après le nom. */
  readonly libelle: string;
}

const ORDRE: readonly Role[] = [
  'visiteur',
  'adherent',
  'livreur',
  'benevole',
  'salarie',
  'direction',
  'reseau',
  'partenaire',
];

const IDENTITES: Readonly<Record<Role, Identite>> = {
  visiteur: { nom: '', libelle: 'Visiteur' },
  adherent: { nom: 'Claire', libelle: 'adhérente' },
  livreur: { nom: '', libelle: 'Livreur' },
  benevole: { nom: '', libelle: 'Bénévole' },
  salarie: { nom: '', libelle: 'Salarié permanent' },
  direction: { nom: 'Marie', libelle: 'direction' },
  reseau: { nom: '', libelle: 'Réseau Cocagne' },
  partenaire: { nom: '', libelle: 'Partenaire' },
};

const ACCUEILS: Readonly<Record<Role, string>> = {
  visiteur: '/a_propos',
  adherent: '/adherent',
  livreur: '/tournee',
  benevole: '/gestion',
  salarie: '/gestion',
  direction: '/gestion',
  reseau: '/gestion',
  partenaire: '/api',
};

/**
 * Session du front office : rôle, jardin et identité affichée.
 *
 * Le rôle est simulé en attendant l'authentification. L'en-tête et le menu ne lisent
 * que ce service : brancher l'API reviendra à remplacer `definirRole` par le rôle
 * renvoyé par le serveur, sans toucher à l'affichage.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly roleInterne = signal<Role>('visiteur');

  /** Rôle de la personne connectée. */
  readonly role = this.roleInterne.asReadonly();

  /** Rôles proposés par le sélecteur de simulation, dans l'ordre de la page 14. */
  readonly roles = ORDRE;

  /** Jardin consulté : un jardin correspond à une adresse (proposition, page 6). */
  readonly jardin = signal('Thaon');

  /** Vrai dès qu'un rôle autre que visiteur est actif. */
  readonly estConnecte = computed(() => this.role() !== 'visiteur');

  /** Texte de l'en-tête pour le rôle actif, par exemple « Marie (direction) ». */
  readonly etiquette = computed(() => this.etiquetteDe(this.role()));

  /** Écran d'accueil du rôle actif, ouvert après un changement de rôle. */
  readonly accueil = computed(() => ACCUEILS[this.role()]);

  /** Applique le rôle simulé. */
  definirRole(role: Role): void {
    this.roleInterne.set(role);
  }

  /** Texte d'en-tête d'un rôle donné, par exemple « Claire (adhérente) ». */
  etiquetteDe(role: Role): string {
    const { nom, libelle } = IDENTITES[role];
    return nom ? `${nom} (${libelle})` : libelle;
  }
}
