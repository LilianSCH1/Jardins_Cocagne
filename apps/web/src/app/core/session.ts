import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Reponse, ReponseErreur, UtilisateurConnecte } from '@cocagne/shared';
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

/** Résultat d'une tentative de connexion : rien en cas de succès, sinon le message à afficher. */
export type ResultatConnexion = { readonly ok: true } | { readonly ok: false; readonly message: string };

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
    return utilisateur ? `${utilisateur.prenom} (${LIBELLES[utilisateur.role]})` : LIBELLES.visiteur;
  });

  /** Écran d'accueil du rôle actif, ouvert après la connexion. */
  readonly accueil = computed(() => ACCUEILS[this.role()]);

  /** Lit la session ouverte, au démarrage de l'application. Ne lève jamais. */
  async charger(): Promise<void> {
    try {
      const reponse = await firstValueFrom(
        this.http.get<Reponse<Utilisateur>>('/api/v1/auth/moi'),
      );
      this.utilisateurInterne.set(reponse.donnees);
    } catch {
      this.utilisateurInterne.set(null);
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
