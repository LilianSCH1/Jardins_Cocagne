import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { GestionPage } from '../../core/gestion-page';
import {
  messageErreur,
  type Abonnement,
  type AdherentResume,
  type Depot,
  type Produit,
  type Saison,
  type Tournee,
} from '../../core/gestion.service';
import { SkeletonLigne } from '../../layout/skeleton/skeleton';

@Component({
  selector: 'app-gestion-abonnements',
  imports: [FormsModule, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Paniers et abonnements</h1>
      @if (erreur()) {
        <p class="gestion__erreur" role="alert">{{ erreur() }}</p>
      }
      @if (message()) {
        <p class="gestion__ok" role="status">{{ message() }}</p>
      }

      <h2 class="page-section">Paniers</h2>
      <form class="gestion__ligne" (ngSubmit)="creerProduit()">
        <input
          name="produitNom"
          placeholder="Petit panier"
          [(ngModel)]="nouveauProduit.nom"
          required
        />
        <input
          name="produitPrix"
          type="number"
          placeholder="Prix"
          [(ngModel)]="nouveauProduit.prix"
          min="0"
          required
        />
        <button class="bouton" type="submit">Ajouter le panier</button>
      </form>
      @if (chargement()) {
        <ul class="liste" aria-hidden="true">
          @for (n of [1, 2]; track n) {
            <app-skeleton-ligne [avecAction]="false" largeurTitre="35%" largeurDetail="25%" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (produit of produits(); track produit.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>{{ produit.nom }}</strong>
                <span>{{ produit.prix }} € · {{ produit.actif ? 'actif' : 'inactif' }}</span>
              </span>
            </li>
          } @empty {
            <li class="page-texte">Aucun panier.</li>
          }
        </ul>
      }

      <h2 class="page-section">Nouvel abonnement</h2>
      <form class="gestion__grille" (ngSubmit)="creerAbonnement()">
        <label
          >Adhérent
          <select name="aboAdherent" [(ngModel)]="nouvelAbonnement.adherentId" required>
            <option value="">Choisir</option>
            @for (a of adherents(); track a.id) {
              <option [value]="a.id">{{ a.nom }} {{ a.prenom }}</option>
            }
          </select>
        </label>
        <label
          >Panier
          <select name="aboProduit" [(ngModel)]="nouvelAbonnement.produitId" required>
            <option value="">Choisir</option>
            @for (p of produits(); track p.id) {
              <option [value]="p.id">{{ p.nom }}</option>
            }
          </select>
        </label>
        <label
          >Dépôt
          <select name="aboDepot" [(ngModel)]="nouvelAbonnement.depotId" required>
            <option value="">Choisir</option>
            @for (d of depots(); track d.id) {
              <option [value]="d.id" [disabled]="d.complet">
                {{ d.nom }} ({{ d.occupation }}/{{ d.capacite ?? '∞' }})
              </option>
            }
          </select>
        </label>
        <label
          >Tournée
          <select name="aboTournee" [(ngModel)]="nouvelAbonnement.tourneeId" required>
            <option value="">Choisir</option>
            @for (t of tournees(); track t.id) {
              <option [value]="t.id">{{ t.nom }}</option>
            }
          </select>
        </label>
        <label
          >Saison
          <select name="aboSaison" [(ngModel)]="nouvelAbonnement.saisonId" required>
            <option value="">Choisir</option>
            @for (s of saisons(); track s.id) {
              <option [value]="s.id">{{ s.nom }}</option>
            }
          </select>
        </label>
        <label
          >Fréquence
          <select name="aboFrequence" [(ngModel)]="nouvelAbonnement.frequence">
            <option value="hebdomadaire">Chaque semaine</option>
            <option value="quinzaine">Tous les 15 jours</option>
            <option value="mensuelle">Une fois par mois</option>
          </select>
        </label>
        @if (nouvelAbonnement.frequence === 'mensuelle') {
          <label
            >Semaine du mois
            <select name="aboSemaineMois" [(ngModel)]="nouvelAbonnement.semaineDuMois">
              <option [ngValue]="null">Automatique</option>
              @for (semaine of [1, 2, 3, 4, 5]; track semaine) {
                <option [ngValue]="semaine">{{ semaine }}e semaine</option>
              }
            </select>
          </label>
        }
        <label
          >Début<input name="aboDebut" type="date" [(ngModel)]="nouvelAbonnement.debut" required
        /></label>
        <label>Fin<input name="aboFin" type="date" [(ngModel)]="nouvelAbonnement.fin" /></label>
        <label
          >Nombre de livraisons
          <input
            name="aboNombre"
            type="number"
            [(ngModel)]="nouvelAbonnement.nombreLivraisons"
            min="1"
            required
          />
        </label>
        <label
          >Parité quinzaine
          <select name="aboParite" [(ngModel)]="nouvelAbonnement.parite">
            <option [ngValue]="null">Automatique</option>
            <option [ngValue]="0">Semaine paire</option>
            <option [ngValue]="1">Semaine impaire</option>
          </select>
        </label>
        <button class="bouton bouton--citron" type="submit">Créer l'abonnement</button>
      </form>

      <h2 class="page-section">
        Abonnements
        @if (!chargement()) {
          ({{ abonnements().length }})
        }
      </h2>
      @if (chargement()) {
        <ul class="liste" role="status" aria-label="Chargement des abonnements">
          @for (n of [1, 2, 3, 4]; track n) {
            <app-skeleton-ligne largeurTitre="50%" largeurDetail="70%" largeurAction="9rem" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (abonnement of abonnements(); track abonnement.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong
                  >{{ abonnement.adherent.prenom }} {{ abonnement.adherent.nom }} ·
                  {{ abonnement.produit.nom }}</strong
                >
                <span>
                  {{ abonnement.depot.nom }} · {{ abonnement.tournee?.nom ?? 'sans tournée' }} ·
                  {{ abonnement.frequence }} · {{ abonnement.livraisonsGenerees }}/{{
                    abonnement.nombreLivraisons
                  }}
                  livraisons
                </span>
              </span>
              <button class="bouton" type="button" (click)="generer(abonnement)">
                Générer le calendrier
              </button>
            </li>
          } @empty {
            <li class="page-texte">Aucun abonnement.</li>
          }
        </ul>
      }
    </section>
  `,
})
export class GestionAbonnements extends GestionPage {
  protected readonly abonnements = signal<Abonnement[]>([]);
  protected readonly adherents = signal<AdherentResume[]>([]);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly depots = signal<Depot[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly chargement = signal(true);
  protected nouveauProduit = { nom: '', prix: 0 };
  protected nouvelAbonnement = {
    adherentId: '',
    produitId: '',
    depotId: '',
    tourneeId: '',
    saisonId: '',
    frequence: 'hebdomadaire' as 'hebdomadaire' | 'quinzaine' | 'mensuelle',
    debut: '',
    fin: '',
    nombreLivraisons: 25,
    parite: null as number | null,
    semaineDuMois: null as number | null,
  };

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      const [abonnements, adherents, produits, depots, tournees, reglages] = await Promise.all([
        this.service.abonnements(),
        this.service.adherents(),
        this.service.produits(),
        this.service.depots(),
        this.service.tournees(),
        this.service.reglages(),
      ]);
      this.abonnements.set(abonnements);
      this.adherents.set(adherents);
      this.produits.set(produits);
      this.depots.set(depots);
      this.tournees.set(tournees);
      this.saisons.set(reglages.saisons);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async creerProduit(): Promise<void> {
    await this.lancer(async () => {
      await this.service.creerProduit(this.nouveauProduit.nom, Number(this.nouveauProduit.prix));
      this.nouveauProduit = { nom: '', prix: 0 };
    }, 'Panier ajouté.');
  }

  protected async creerAbonnement(): Promise<void> {
    await this.lancer(
      () =>
        this.service.creerAbonnement({
          ...this.nouvelAbonnement,
          fin: this.nouvelAbonnement.fin || null,
          semaineDuMois:
            this.nouvelAbonnement.frequence === 'mensuelle'
              ? this.nouvelAbonnement.semaineDuMois
              : null,
        }),
      'Abonnement créé.',
    );
  }

  protected async generer(abonnement: Abonnement): Promise<void> {
    await this.lancer(() => this.service.genererCalendrier(abonnement.id), 'Calendrier généré.');
  }
}
