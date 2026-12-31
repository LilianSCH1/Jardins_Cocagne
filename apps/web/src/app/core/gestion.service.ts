import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Reponse } from '@cocagne/shared';
import { firstValueFrom } from 'rxjs';

export interface JardinReglages {
  id: string;
  slug: string;
  nom: string;
  raisonSociale: string | null;
  siegeSocial: string | null;
  adresseGestion: string | null;
  adresse: string | null;
  codePostal: string;
  ville: string;
  siret: string | null;
  logoUrl: string | null;
  email: string | null;
  telephone: string | null;
  contact: string | null;
  siteWeb: string | null;
  iban: string | null;
  bic: string | null;
  ics: string | null;
  soumisTva: boolean;
  periodeAdhesion: 'annee_civile' | 'avril_mars';
  dateCharniere: string | null;
  tarifTrimestriel: number | null;
  partReseau: number | null;
}
export interface Saison {
  id: string;
  nom: string;
  debut: string;
  fin: string;
}
export interface Fermeture {
  id: string;
  date: string;
  dateDebut: string;
  dateFin: string;
  type: 'ferie' | 'fermeture' | 'exceptionnelle';
  motif: string;
  decalages: { tourneeId: string; dateReport: string }[];
}
export interface JourFerie {
  date: string;
  motif: string;
}
export interface AdherentResume {
  id: string;
  type: 'physique' | 'morale';
  civilite: string | null;
  raisonSociale: string | null;
  nom: string;
  prenom: string;
  email: string | null;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  adresse: string | null;
  codePostal: string;
  ville: string;
  profession: string | null;
  dateNaissance: string | null;
  commentaire: string | null;
  dispenseAdhesion: boolean;
  categorie: { id: string; nom: string } | null;
}
export interface Categorie {
  id: string;
  nom: string;
}
export interface TypeAdhesion {
  id: string;
  nom: string;
  montant: number;
}
export interface Adhesion {
  id: string;
  dateDebut: string | null;
  dateFin: string | null;
  statut: 'en_attente' | 'active' | 'expiree' | 'annulee';
  payeeLe: string | null;
  montant: number | null;
  saison: { id: string; nom: string; debut?: string; fin?: string };
  typeAdhesion: { id: string; nom: string; montant: number };
  adherent?: { id: string; nom: string; prenom: string };
}
export interface Produit {
  id: string;
  nom: string;
  unite: string;
  prix: number;
  marge: number | null;
  type: 'elementaire' | 'lot' | 'non_alimentaire';
  description: string | null;
  photoUrl: string | null;
  actif: boolean;
}
export interface Depot {
  id: string;
  nom: string;
  adresse: string;
  codePostal: string;
  ville: string;
  latitude: number | null;
  longitude: number | null;
  capacite: number | null;
  actif: boolean;
  categorie: 'ouvert' | 'reserve' | 'professionnel';
  categorieClientId: string | null;
  texteReserve: string | null;
  email: string | null;
  siteWeb: string | null;
  photoUrl: string | null;
  presentation: string | null;
  commentaire: string | null;
  referent: string | null;
  referentEmail: string | null;
  referentTelephone: string | null;
  telephone: string | null;
  creneauLivraison: string | null;
  horaires: string | null;
  occupation: number;
  complet: boolean;
  protege: boolean;
}
export interface Tournee {
  id: string;
  nom: string;
  nomCourt: string | null;
  jourSemaine: number;
  jourPreparation: number | null;
  couleur: string;
  arrets: { ordre: number; depot: Pick<Depot, 'id' | 'nom' | 'ville' | 'capacite'> }[];
}
export interface Abonnement {
  id: string;
  frequence: 'hebdomadaire' | 'quinzaine' | 'mensuelle';
  debut: string;
  fin: string | null;
  nombreLivraisons: number;
  parite: number | null;
  semaineDuMois: number | null;
  statut: 'actif' | 'suspendu' | 'termine';
  adherent: { id: string; nom: string; prenom: string };
  produit: { id: string; nom: string; prix: number };
  depot: { id: string; nom: string; capacite: number | null };
  tournee: { id: string; nom: string; couleur: string; jourSemaine: number } | null;
  saison: { id: string; nom: string };
  livraisonsGenerees: number;
}
export interface Livraison {
  id: string;
  date: string;
  statut: string;
  abonnement: {
    adherent: { id: string; nom: string; prenom: string; telephone: string | null };
    produit: { id: string; nom: string };
    depot: { id: string; nom: string };
    tournee: { id: string; nom: string; nomCourt: string | null; couleur: string } | null;
  };
}
export interface FeuilleRoute {
  tournee: {
    id: string;
    nom: string;
    nomCourt: string | null;
    couleur: string;
    jourSemaine: number;
  };
  date: string;
  arrets: {
    ordre: number;
    depot: Pick<Depot, 'id' | 'nom' | 'adresse' | 'codePostal' | 'ville'> & {
      referent: string | null;
      telephone: string | null;
      horaires: string | null;
    };
    paniers: number;
    adherents: { nom: string; prenom: string; produit: string }[];
  }[];
}

/** Toutes les écritures de la gestion passent par ici ; le jeton CSRF est ajouté par l'intercepteur. */
@Injectable({ providedIn: 'root' })
export class GestionService {
  private readonly http = inject(HttpClient);

  reglages(): Promise<{
    jardin: JardinReglages;
    saisons: Saison[];
    fermetures: Fermeture[];
    joursFeries: JourFerie[];
  }> {
    return this.lire('/api/v1/reglages');
  }
  majJardin(donnees: Record<string, unknown>): Promise<JardinReglages> {
    return this.ecrire('patch', '/api/v1/reglages/jardin', donnees);
  }
  creerSaison(donnees: Record<string, unknown>): Promise<Saison> {
    return this.ecrire('post', '/api/v1/reglages/saisons', donnees);
  }
  supprimerSaison(id: string): Promise<void> {
    return this.supprimer(`/api/v1/reglages/saisons/${id}`);
  }
  creerFermeture(donnees: Record<string, unknown>): Promise<Fermeture> {
    return this.ecrire('post', '/api/v1/reglages/fermetures', donnees);
  }
  supprimerFermeture(id: string): Promise<void> {
    return this.supprimer(`/api/v1/reglages/fermetures/${id}`);
  }

  adherents(): Promise<AdherentResume[]> {
    return this.lire('/api/v1/adherents');
  }
  creerAdherent(donnees: Record<string, unknown>): Promise<AdherentResume> {
    return this.ecrire('post', '/api/v1/adherents', donnees);
  }
  majAdherent(id: string, donnees: Record<string, unknown>): Promise<AdherentResume> {
    return this.ecrire('patch', `/api/v1/adherents/${id}`, donnees);
  }
  supprimerAdherent(id: string): Promise<void> {
    return this.supprimer(`/api/v1/adherents/${id}`);
  }
  categories(): Promise<Categorie[]> {
    return this.lire('/api/v1/categories');
  }
  creerCategorie(nom: string): Promise<Categorie> {
    return this.ecrire('post', '/api/v1/categories', { nom });
  }
  typesAdhesion(): Promise<TypeAdhesion[]> {
    return this.lire('/api/v1/types-adhesion');
  }
  creerTypeAdhesion(nom: string, montant: number): Promise<TypeAdhesion> {
    return this.ecrire('post', '/api/v1/types-adhesion', { nom, montant });
  }
  adhesions(saisonId?: string): Promise<Adhesion[]> {
    return this.lire('/api/v1/adhesions', saisonId ? { saisonId } : {});
  }
  creerAdhesion(donnees: Record<string, unknown>): Promise<Adhesion> {
    return this.ecrire('post', '/api/v1/adhesions', donnees);
  }

  produits(): Promise<Produit[]> {
    return this.lire('/api/v1/produits');
  }
  creerProduit(nom: string, prix: number): Promise<Produit> {
    return this.ecrire('post', '/api/v1/produits', { nom, prix });
  }
  abonnements(): Promise<Abonnement[]> {
    return this.lire('/api/v1/abonnements');
  }
  creerAbonnement(donnees: Record<string, unknown>): Promise<Abonnement> {
    return this.ecrire('post', '/api/v1/abonnements', donnees);
  }
  changerStatutAbonnement(id: string, statut: Abonnement['statut']): Promise<Abonnement> {
    return this.ecrire('patch', `/api/v1/abonnements/${id}`, { statut });
  }

  depots(): Promise<Depot[]> {
    return this.lire('/api/v1/depots');
  }
  creerDepot(donnees: Record<string, unknown>): Promise<Depot> {
    return this.ecrire('post', '/api/v1/depots', donnees);
  }
  majDepot(id: string, donnees: Record<string, unknown>): Promise<Depot> {
    return this.ecrire('patch', `/api/v1/depots/${id}`, donnees);
  }
  supprimerDepot(id: string): Promise<void> {
    return this.supprimer(`/api/v1/depots/${id}`);
  }
  tournees(): Promise<Tournee[]> {
    return this.lire('/api/v1/tournees');
  }
  creerTournee(donnees: Record<string, unknown>): Promise<Tournee> {
    return this.ecrire('post', '/api/v1/tournees', donnees);
  }
  majTournee(id: string, donnees: Record<string, unknown>): Promise<Tournee> {
    return this.ecrire('patch', `/api/v1/tournees/${id}`, donnees);
  }
  enregistrerArrets(id: string, depotIds: string[]): Promise<void> {
    return this.ecrire('put', `/api/v1/tournees/${id}/arrets`, { depotIds });
  }

  calendrier(
    id: string,
  ): Promise<{
    abonnement: {
      id: string;
      nombreLivraisons: number;
      frequence: string;
      tournee: Tournee | null;
    };
    livraisons: Livraison[];
    manquantes: number;
  }> {
    return this.lire(`/api/v1/abonnements/${id}/calendrier`);
  }
  genererCalendrier(id: string): Promise<{ dates: string[]; livraisons: Livraison[] }> {
    return this.ecrire('post', `/api/v1/abonnements/${id}/calendrier`, { remplacer: false });
  }
  livraisons(filtres: Record<string, string> = {}): Promise<Livraison[]> {
    return this.lire('/api/v1/livraisons', filtres);
  }
  deplacerLivraison(id: string, date: string): Promise<Livraison> {
    return this.ecrire('patch', `/api/v1/livraisons/${id}`, { date });
  }
  feuilleDeRoute(tourneeId: string, date: string): Promise<FeuilleRoute> {
    return this.lire(`/api/v1/tournees/${tourneeId}/feuille-de-route`, { date });
  }

  private async lire<T>(url: string, params: Record<string, string> = {}): Promise<T> {
    const reponse = await firstValueFrom(
      this.http.get<Reponse<T>>(url, { params: new HttpParams({ fromObject: params }) }),
    );
    return reponse.donnees;
  }
  private async ecrire<T>(
    methode: 'post' | 'patch' | 'put',
    url: string,
    corps: unknown,
  ): Promise<T> {
    const requete =
      methode === 'post'
        ? this.http.post<Reponse<T>>(url, corps)
        : methode === 'patch'
          ? this.http.patch<Reponse<T>>(url, corps)
          : this.http.put<Reponse<T>>(url, corps);
    const reponse = await firstValueFrom(requete);
    return reponse.donnees;
  }
  private async supprimer(url: string): Promise<void> {
    await firstValueFrom(this.http.delete(url));
  }
}

export function messageErreur(erreur: unknown): string {
  if (erreur instanceof HttpErrorResponse) {
    const corps = erreur.error as { erreur?: { message?: string } } | null;
    if (corps?.erreur?.message) return corps.erreur.message;
  }
  return 'Action impossible pour le moment.';
}
