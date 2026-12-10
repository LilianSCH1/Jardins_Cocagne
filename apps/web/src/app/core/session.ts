import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type {
  Reponse,
  ReponseErreur,
  RoleApi,
  RolesDemo,
  UtilisateurConnecte,
} from '@cocagne/shared';
import { firstValueFrom } from 'rxjs';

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
export interface Utilisateur extends Omit<UtilisateurConnecte, 'role'> {
  readonly role: Exclude<Role, 'visiteur'>;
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

/** Rôle ouvert d'office en démonstration : celui qui voit le plus d'écrans. */
const ROLE_DEMO_PAR_DEFAUT: RoleApi = 'direction';
/** Retenu le temps de l'onglet : la personne a choisi de rester visiteur. */
const CLE_VISITEUR = 'cocagne-demo-visiteur';
/**
 * Rôles proposés quand l'API ne répond pas : la démonstration reste affichée plutôt
 * qu'un « Se connecter » qui ne mènerait nulle part (rendus 15 à 17, sans connexion).
 */
const ROLES_DEMO_HORS_LIGNE: readonly Role[] = [
  'direction',
  'salarie',
  'benevole',
  'livreur',
  'adherent',
];

/** Libellé d'un rôle, par exemple « bénévole ». */
export function libelleRole(role: Role): string {
  return LIBELLES[role];
}

/** Résultat d'une tentative de connexion : rien en cas de succès, sinon le message à afficher. */
export type ResultatConnexion =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/**
 * Session de l'interface : la personne connectée, lue dans l'API.
 *
 * Le cookie de session est httpOnly : l'interface ne le voit jamais et demande à
 * `/api/v1/auth/moi` qui est connecté. Le menu et les gardes ne lisent que ce
 * service ; le contrôle qui fait foi reste celui de l'API.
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

  /** Écran d'accueil du rôle actif, ouvert après la connexion. */
  readonly accueil = computed(() => ACCUEILS[this.role()]);

  private readonly rolesDemoInterne = signal<readonly Role[]>([]);

  /**
   * Rôles qu'on peut essayer sans mot de passe, visiteur compris ; vide si l'API
   * n'a pas l'accès de démonstration. L'interface remplace alors la connexion par
   * un choix de rôle.
   */
  readonly rolesDemo = this.rolesDemoInterne.asReadonly();

  /** Vrai quand l'accès de démonstration remplace la connexion. */
  readonly estDemo = computed(() => this.rolesDemo().length > 0);

  private readonly serveurInjoignableInterne = signal(false);

  /** Vrai quand l'API n'a pas répondu au démarrage (non lancée, ou en panne). */
  readonly serveurInjoignable = this.serveurInjoignableInterne.asReadonly();

  /**
   * Lit la session ouverte, au démarrage de l'application. Ne lève jamais.
   *
   * En démonstration, sans session ouverte, ouvre celle de la direction : on arrive
   * directement dans l'application, sans écran de connexion.
   */
  async charger(): Promise<void> {
    let injoignable = false;
    const [moi, demo] = await Promise.all([
      this.lire<Utilisateur>('/api/v1/auth/moi'),
      this.lire<RolesDemo>('/api/v1/auth/demo', () => (injoignable = true)),
    ]);
    this.utilisateurInterne.set(moi ?? null);
    this.serveurInjoignableInterne.set(injoignable);
    if (demo) this.rolesDemoInterne.set(['visiteur', ...demo.roles]);
    else if (injoignable) this.rolesDemoInterne.set(['visiteur', ...ROLES_DEMO_HORS_LIGNE]);
    else this.rolesDemoInterne.set([]);

    if (!moi && demo?.roles.includes(ROLE_DEMO_PAR_DEFAUT) && !resteVisiteur()) {
      await this.essayer(ROLE_DEMO_PAR_DEFAUT);
    }
  }

  /** Démonstration : passe au rôle choisi, sans mot de passe. Renvoie vrai si c'est fait. */
  async essayer(role: Role): Promise<boolean> {
    if (role === 'visiteur') {
      retenirVisiteur(true);
      await this.deconnecter().catch(() => undefined);
      return true;
    }
    try {
      const reponse = await firstValueFrom(
        this.http.post<Reponse<Utilisateur>>('/api/v1/auth/demo', { role }),
      );
      retenirVisiteur(false);
      this.utilisateurInterne.set(reponse.donnees);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Démonstration : ouvre un rôle autorisé sur l'écran demandé, pour qu'un lien direct
   * (par exemple /gestion/depots) s'ouvre sans passer par le choix du rôle.
   * La direction est préférée quand elle est autorisée. Renvoie vrai si c'est fait.
   */
  async essayerPour(roles: readonly Role[]): Promise<boolean> {
    const possibles = roles.filter(
      (role) => role !== 'visiteur' && this.rolesDemo().includes(role),
    );
    const role = possibles.includes(ROLE_DEMO_PAR_DEFAUT) ? ROLE_DEMO_PAR_DEFAUT : possibles[0];
    return role ? this.essayer(role) : false;
  }

  private async lire<T>(url: string, siInjoignable?: () => void): Promise<T | undefined> {
    try {
      return (await firstValueFrom(this.http.get<Reponse<T>>(url))).donnees;
    } catch (erreur) {
      if (erreur instanceof HttpErrorResponse && (erreur.status === 0 || erreur.status >= 500)) {
        siInjoignable?.();
      }
      return undefined;
    }
  }

  async connecter(email: string, motDePasse: string): Promise<ResultatConnexion> {
    try {
      const reponse = await firstValueFrom(
        this.http.post<Reponse<Utilisateur>>('/api/v1/auth/connexion', { email, motDePasse }),
      );
      this.utilisateurInterne.set(reponse.donnees);
      return { ok: true };
    } catch (erreur) {
      return { ok: false, message: messageDe(erreur) };
    }
  }

  async deconnecter(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/v1/auth/deconnexion', null));
    } finally {
      this.utilisateurInterne.set(null);
    }
  }

  /** Ouvre une session déjà vérifiée (tests, ou réponse de connexion). */
  ouvrir(utilisateur: Utilisateur | null): void {
    this.utilisateurInterne.set(utilisateur);
  }
}

function resteVisiteur(): boolean {
  try {
    return sessionStorage.getItem(CLE_VISITEUR) === 'oui';
  } catch {
    return false;
  }
}

function retenirVisiteur(oui: boolean): void {
  try {
    if (oui) sessionStorage.setItem(CLE_VISITEUR, 'oui');
    else sessionStorage.removeItem(CLE_VISITEUR);
  } catch {
    // Stockage indisponible (navigation privée) : le choix vaut jusqu'au rechargement.
  }
}

function messageDe(erreur: unknown): string {
  if (erreur instanceof HttpErrorResponse) {
    const corps = erreur.error as Partial<ReponseErreur> | null;
    if (corps?.erreur?.message) return corps.erreur.message;
    if (erreur.status === 0 || erreur.status >= 500) {
      return 'Le serveur ne répond pas pour le moment. Réessayez dans quelques instants.';
    }
  }
  return 'La connexion a échoué.';
}
