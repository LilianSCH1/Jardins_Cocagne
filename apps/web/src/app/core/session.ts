import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Reponse, UtilisateurConnecte } from '@cocagne/shared';
import { firstValueFrom, timeout, type Observable } from 'rxjs';

/**
 * Rôles de la proposition technique, page 14, plus le visiteur non connecté.
 *
 * Les cinq premiers après le visiteur sont ceux de l'API ; `reseau` et `partenaire`
 * ont déjà leur menu mais pas encore de compte côté serveur.
 */
export type Role =
  | 'visiteur'
  | 'adherent'
  | 'livreur'
  | 'benevole'
  | 'salarie'
  | 'direction'
  | 'reseau'
  | 'partenaire';

/** Personne connectée, vue par l'interface. */
export interface Utilisateur extends Omit<UtilisateurConnecte, 'role' | 'roles'> {
  readonly role: Exclude<Role, 'visiteur'>;
  readonly roles?: readonly Exclude<Role, 'visiteur'>[];
}

const LIBELLES: Readonly<Record<Role, string>> = {
  visiteur: 'Visiteur',
  adherent: 'adhérent',
  livreur: 'livreur',
  benevole: 'bénévole',
  salarie: 'salarié',
  direction: 'direction',
  reseau: 'réseau Cocagne',
  partenaire: 'partenaire',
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

/** Utilisateurs proposés par le menu du compte, du plus simple au plus complet. */
export const ROLES_A_VISITER: readonly Role[] = [
  'visiteur',
  'adherent',
  'livreur',
  'benevole',
  'salarie',
  'direction',
  'reseau',
  'partenaire',
];

/** Rôle ouvert à l'arrivée : celui qui voit le plus d'écrans. */
const ROLE_PAR_DEFAUT: Role = 'direction';
/** Menus sans compte côté serveur : toujours en aperçu. */
const SANS_COMPTE: readonly Role[] = ['reseau', 'partenaire'];
/** Rôle choisi, retenu le temps de l'onglet. */
const CLE_ROLE = 'cocagne-role';
/** Au-delà, l'API est tenue pour absente : elle ne doit jamais bloquer la visite. */
const DELAI_API_MS = 5000;

/** Libellé d'un rôle, par exemple « Bénévole ». */
export function libelleRole(role: Role): string {
  return LIBELLES[role].charAt(0).toUpperCase() + LIBELLES[role].slice(1);
}

/**
 * Session de l'interface : la personne connectée, lue dans l'API.
 *
 * Le cookie de session est httpOnly : l'interface ne le voit jamais et demande à
 * `/api/v1/auth/moi` qui est connecté. Le menu et les gardes ne lisent que ce
 * service ; le contrôle qui fait foi reste celui de l'API.
 *
 * Il n'y a pas d'écran de connexion : on passe d'un utilisateur à l'autre avec
 * `changer`. L'API ouvre alors la session d'un compte fictif ; si elle ne le peut
 * pas, les écrans s'ouvrent quand même, en aperçu et sans données.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly utilisateurInterne = signal<Utilisateur | null>(null);

  /** Personne connectée, ou `null` pour un visiteur. */
  readonly utilisateur = this.utilisateurInterne.asReadonly();

  /** Rôle de la personne connectée. */
  readonly role = computed<Role>(() => this.utilisateur()?.role ?? 'visiteur');

  /** Ville du jardin consulté, affichée dans le menu. */
  readonly jardin = signal('Thaon');

  /** Vrai dès qu'une personne est connectée. */
  readonly estConnecte = computed(() => this.utilisateur() !== null);

  /** Texte de l'en-tête, par exemple « Claire (adhérent) ». */
  readonly etiquette = computed(() => {
    const utilisateur = this.utilisateur();
    return utilisateur
      ? `${utilisateur.prenom} (${LIBELLES[utilisateur.role]})`
      : LIBELLES.visiteur;
  });

  /** Écran d'accueil du rôle actif, ouvert après un changement d'utilisateur. */
  readonly accueil = computed(() => ACCUEILS[this.role()]);

  private readonly apercuInterne = signal(false);

  /** Vrai quand l'API n'a pas ouvert de session : écrans visibles, mais sans données. */
  readonly apercu = this.apercuInterne.asReadonly();

  /** Initialisation lancée une seule fois au démarrage de l'application. */
  private initialisation?: Promise<void>;

  /**
   * Démarre l'initialisation de la session sans bloquer l'affichage de la coquille.
   * Plusieurs appels partagent la même promesse.
   */
  preparer(): Promise<void> {
    this.initialisation ??= this.charger();
    return this.initialisation;
  }

  /** Attend la fin de l'initialisation si elle est en cours, sans la déclencher. */
  attendre(): Promise<void> {
    return this.initialisation ?? Promise.resolve();
  }

  /**
   * Au démarrage, reprend la session ouverte, sinon ouvre le rôle choisi dans cet
   * onglet, ou la direction. Ne lève jamais.
   */
  async charger(): Promise<void> {
    const choix = roleRetenu();
    if (choix !== 'visiteur') {
      const moi = await this.appeler(this.http.get<Reponse<Utilisateur>>('/api/v1/auth/moi'));
      if (moi && (!choix || choix === moi.donnees.role)) {
        this.ouvrir(moi.donnees);
        return;
      }
    }
    await this.changer(choix ?? ROLE_PAR_DEFAUT);
  }

  /** Passe à un autre utilisateur, sans mot de passe. Aboutit toujours, même sans API. */
  async changer(role: Role): Promise<void> {
    retenirRole(role);
    if (role === 'visiteur' || SANS_COMPTE.includes(role)) {
      // Ferme la session précédente : ses droits ne doivent pas suivre le nouveau rôle.
      await this.appeler(this.http.post('/api/v1/auth/deconnexion', null));
      this.ouvrir(role === 'visiteur' ? null : utilisateurApercu(role), role !== 'visiteur');
      return;
    }
    const reponse = await this.appeler(
      this.http.post<Reponse<Utilisateur>>('/api/v1/auth/demo', { role }),
    );
    if (reponse) this.ouvrir(reponse.donnees);
    else this.ouvrir(utilisateurApercu(role), true);
  }

  /** Affiche cet utilisateur, sans appeler l'API. */
  ouvrir(utilisateur: Utilisateur | null, apercu = false): void {
    this.utilisateurInterne.set(utilisateur);
    this.apercuInterne.set(apercu);
  }

  /** Réponse de l'API, ou `undefined` si elle refuse ou ne répond pas. */
  private async appeler<T>(requete: Observable<T>): Promise<T | undefined> {
    try {
      return await firstValueFrom(requete.pipe(timeout(DELAI_API_MS)));
    } catch {
      return undefined;
    }
  }
}

function utilisateurApercu(role: Exclude<Role, 'visiteur'>): Utilisateur {
  return {
    id: `apercu-${role}`,
    email: `${role}@thaon.test`,
    nom: '',
    prenom: 'Aperçu',
    role,
    roles: [role],
    jardin: { slug: 'thaon', nom: 'Jardin de Cocagne de Thaon-les-Vosges' },
  };
}

function roleRetenu(): Role | undefined {
  try {
    const valeur = sessionStorage.getItem(CLE_ROLE);
    return ROLES_A_VISITER.find((role) => role === valeur);
  } catch {
    return undefined;
  }
}

function retenirRole(role: Role): void {
  try {
    sessionStorage.setItem(CLE_ROLE, role);
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut jusqu'au rechargement.
  }
}
