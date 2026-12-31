import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { GestionPage } from '../../core/gestion-page';
import {
  messageErreur,
  type AdherentResume,
  type Adhesion,
  type Categorie,
  type Saison,
  type TypeAdhesion,
} from '../../core/gestion.service';
import { SkeletonLigne } from '../../layout/skeleton/skeleton';

@Component({
  selector: 'app-gestion-adherents',
  imports: [FormsModule, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Adhérents</h1>
      @if (erreur()) {
        <p class="gestion__erreur" role="alert">{{ erreur() }}</p>
      }
      @if (message()) {
        <p class="gestion__ok" role="status">{{ message() }}</p>
      }

      <h2 class="page-section">Nouvel adhérent</h2>
      <form class="gestion__grille" (ngSubmit)="creerAdherent()">
        <label
          >Type
          <select name="type" [(ngModel)]="nouvelAdherent.type">
            <option value="physique">Particulier</option>
            <option value="morale">Professionnel / structure</option>
          </select>
        </label>
        <label>Civilité<input name="civilite" [(ngModel)]="nouvelAdherent.civilite" /></label>
        <label
          >Raison sociale
          <input name="raisonSociale" [(ngModel)]="nouvelAdherent.raisonSociale" />
        </label>
        <label>Nom<input name="nom" [(ngModel)]="nouvelAdherent.nom" required /></label>
        <label>Prénom<input name="prenom" [(ngModel)]="nouvelAdherent.prenom" required /></label>
        <label>E-mail<input name="email" type="email" [(ngModel)]="nouvelAdherent.email" /></label>
        <label>Téléphone<input name="tel" [(ngModel)]="nouvelAdherent.telephone" /></label>
        <label>Adresse<input name="adresse" [(ngModel)]="nouvelAdherent.adresse" /></label>
        <label
          >Code postal<input
            name="cp"
            [(ngModel)]="nouvelAdherent.codePostal"
            maxlength="5"
            required
        /></label>
        <label>Ville<input name="ville" [(ngModel)]="nouvelAdherent.ville" required /></label>
        <label
          >Catégorie
          <select name="categorie" [(ngModel)]="nouvelAdherent.categorieId">
            <option value="">Aucune</option>
            @for (categorie of categories(); track categorie.id) {
              <option [value]="categorie.id">{{ categorie.nom }}</option>
            }
          </select>
        </label>
        <button class="bouton bouton--citron" type="submit">Créer l'adhérent</button>
      </form>

      <div class="gestion__deux">
        <form class="gestion__carte" (ngSubmit)="creerCategorie()">
          <h2 class="page-section">Catégories</h2>
          <div class="gestion__ligne">
            <input name="catNom" placeholder="Nom" [(ngModel)]="nouvelleCategorie" />
            <button class="bouton" type="submit">Ajouter</button>
          </div>
          @if (chargement()) {
            <ul class="liste" aria-hidden="true">
              @for (n of [1, 2, 3]; track n) {
                <app-skeleton-ligne [avecAction]="false" />
              }
            </ul>
          } @else {
            <ul class="liste">
              @for (categorie of categories(); track categorie.id) {
                <li class="ligne">
                  <span>{{ categorie.nom }}</span>
                </li>
              }
            </ul>
          }
        </form>

        <form class="gestion__carte" (ngSubmit)="creerType()">
          <h2 class="page-section">Types d'adhésion</h2>
          <div class="gestion__ligne">
            <input name="typeNom" placeholder="Nom" [(ngModel)]="nouveauType.nom" />
            <input
              name="typeMontant"
              type="number"
              placeholder="Montant"
              [(ngModel)]="nouveauType.montant"
            />
            <button class="bouton" type="submit">Ajouter</button>
          </div>
          @if (chargement()) {
            <ul class="liste" aria-hidden="true">
              @for (n of [1, 2, 3]; track n) {
                <app-skeleton-ligne [avecAction]="false" />
              }
            </ul>
          } @else {
            <ul class="liste">
              @for (type of types(); track type.id) {
                <li class="ligne">
                  <span>{{ type.nom }}</span
                  ><strong>{{ type.montant }} €</strong>
                </li>
              }
            </ul>
          }
        </form>
      </div>

      <h2 class="page-section">
        Liste
        @if (!chargement()) {
          ({{ adherents().length }})
        }
      </h2>
      @if (chargement()) {
        <ul class="liste" role="status" aria-label="Chargement des adhérents">
          @for (n of [1, 2, 3, 4]; track n) {
            <app-skeleton-ligne />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (adherent of adherents(); track adherent.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>
                  {{ adherent.raisonSociale || adherent.prenom + ' ' + adherent.nom }}
                </strong>
                <span>
                  {{ adherent.type === 'morale' ? 'Professionnel' : 'Particulier' }} ·
                  {{ adherent.ville }} ·
                  {{ adherent.categorie?.nom ?? 'sans catégorie' }}
                </span>
              </span>
              <button
                class="bouton bouton--danger"
                type="button"
                (click)="supprimerAdherent(adherent)"
              >
                Supprimer
              </button>
            </li>
          } @empty {
            <li class="page-texte">Aucun adhérent.</li>
          }
        </ul>
      }

      <h2 class="page-section">Adhésions</h2>
      <form class="gestion__ligne" (ngSubmit)="creerAdhesion()">
        <select name="adherentAdhesion" [(ngModel)]="adhesion.adherentId" required>
          <option value="">Adhérent</option>
          @for (adherent of adherents(); track adherent.id) {
            <option [value]="adherent.id">{{ adherent.nom }} {{ adherent.prenom }}</option>
          }
        </select>
        <select name="typeAdhesion" [(ngModel)]="adhesion.typeAdhesionId" required>
          <option value="">Type</option>
          @for (type of types(); track type.id) {
            <option [value]="type.id">{{ type.nom }}</option>
          }
        </select>
        <select name="saisonAdhesion" [(ngModel)]="adhesion.saisonId" required>
          <option value="">Saison</option>
          @for (saison of saisons(); track saison.id) {
            <option [value]="saison.id">{{ saison.nom }}</option>
          }
        </select>
        <input name="adhesionDebut" type="date" [(ngModel)]="adhesion.dateDebut" />
        <input name="adhesionFin" type="date" [(ngModel)]="adhesion.dateFin" />
        <input name="payeeLe" type="date" [(ngModel)]="adhesion.payeeLe" />
        <select name="statutAdhesion" [(ngModel)]="adhesion.statut">
          <option value="active">Active</option>
          <option value="en_attente">En attente</option>
          <option value="expiree">Expirée</option>
          <option value="annulee">Annulée</option>
        </select>
        <button class="bouton" type="submit">Enregistrer</button>
      </form>
      @if (chargement()) {
        <ul class="liste" aria-hidden="true">
          @for (n of [1, 2, 3]; track n) {
            <app-skeleton-ligne [avecAction]="false" largeurTitre="40%" largeurDetail="60%" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (item of adhesions(); track item.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>{{ item.adherent?.prenom }} {{ item.adherent?.nom }}</strong>
                <span>
                  {{ item.saison.nom }} · {{ item.typeAdhesion.nom }} ·
                  {{ item.montant ?? item.typeAdhesion.montant }} € ·
                  {{ item.statut }}
                </span>
              </span>
            </li>
          } @empty {
            <li class="page-texte">Aucune adhésion.</li>
          }
        </ul>
      }
    </section>
  `,
})
export class GestionAdherents extends GestionPage {
  protected readonly adherents = signal<AdherentResume[]>([]);
  protected readonly categories = signal<Categorie[]>([]);
  protected readonly types = signal<TypeAdhesion[]>([]);
  protected readonly adhesions = signal<Adhesion[]>([]);
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly chargement = signal(true);
  protected nouvelAdherent = this.adherentVide();
  protected nouvelleCategorie = '';
  protected nouveauType = { nom: '', montant: 0 };
  protected adhesion = {
    adherentId: '',
    typeAdhesionId: '',
    saisonId: '',
    dateDebut: '',
    dateFin: '',
    payeeLe: '',
    statut: 'active' as 'en_attente' | 'active' | 'expiree' | 'annulee',
  };

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      const [adherents, categories, types, adhesions, reglages] = await Promise.all([
        this.service.adherents(),
        this.service.categories(),
        this.service.typesAdhesion(),
        this.service.adhesions(),
        this.service.reglages(),
      ]);
      this.adherents.set(adherents);
      this.categories.set(categories);
      this.types.set(types);
      this.adhesions.set(adhesions);
      this.saisons.set(reglages.saisons);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async creerAdherent(): Promise<void> {
    await this.lancer(async () => {
      await this.service.creerAdherent({
        ...this.nouvelAdherent,
        categorieId: this.nouvelAdherent.categorieId || null,
      });
      this.nouvelAdherent = this.adherentVide();
    }, 'Adhérent créé.');
  }

  protected async supprimerAdherent(adherent: AdherentResume): Promise<void> {
    if (!this.confirmer(`Supprimer l'adhérent ${adherent.prenom} ${adherent.nom} ?`)) return;
    await this.lancer(() => this.service.supprimerAdherent(adherent.id), 'Adhérent supprimé.');
  }

  protected async creerCategorie(): Promise<void> {
    const nom = this.nouvelleCategorie.trim();
    if (!nom) return;
    await this.lancer(async () => {
      await this.service.creerCategorie(nom);
      this.nouvelleCategorie = '';
    }, 'Catégorie ajoutée.');
  }

  protected async creerType(): Promise<void> {
    const nom = this.nouveauType.nom.trim();
    if (!nom) return;
    await this.lancer(async () => {
      await this.service.creerTypeAdhesion(nom, Number(this.nouveauType.montant));
      this.nouveauType = { nom: '', montant: 0 };
    }, "Type d'adhésion ajouté.");
  }

  protected async creerAdhesion(): Promise<void> {
    await this.lancer(async () => {
      await this.service.creerAdhesion({
        adherentId: this.adhesion.adherentId,
        typeAdhesionId: this.adhesion.typeAdhesionId,
        saisonId: this.adhesion.saisonId,
        dateDebut: this.adhesion.dateDebut || null,
        dateFin: this.adhesion.dateFin || null,
        payeeLe: this.adhesion.payeeLe || null,
        statut: this.adhesion.statut,
      });
      this.adhesion = {
        adherentId: '',
        typeAdhesionId: '',
        saisonId: '',
        dateDebut: '',
        dateFin: '',
        payeeLe: '',
        statut: 'active',
      };
    }, 'Adhésion enregistrée.');
  }

  private adherentVide() {
    return {
      type: 'physique' as 'physique' | 'morale',
      civilite: '',
      raisonSociale: '',
      nom: '',
      prenom: '',
      email: '',
      telephone: '',
      adresse: '',
      codePostal: '',
      ville: '',
      categorieId: '',
    };
  }
}
