import { DragDropModule, moveItemInArray, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  GestionService,
  messageErreur,
  type Depot,
  type Tournee,
} from '../../core/gestion.service';

@Component({
  selector: 'app-gestion-depots-tournees',
  imports: [FormsModule, DragDropModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Dépôts et tournées</h1>
      @if (erreur()) {
        <p class="gestion__erreur" role="alert">{{ erreur() }}</p>
      }
      @if (message()) {
        <p class="gestion__ok" role="status">{{ message() }}</p>
      }

      <h2 class="page-section">Nouveau dépôt</h2>
      <form class="gestion__grille" (ngSubmit)="creerDepot()">
        <label>Nom<input name="depotNom" [(ngModel)]="nouveauDepot.nom" required /></label>
        <label
          >Adresse<input name="depotAdresse" [(ngModel)]="nouveauDepot.adresse" required
        /></label>
        <label
          >Code postal<input
            name="depotCp"
            [(ngModel)]="nouveauDepot.codePostal"
            maxlength="5"
            required
        /></label>
        <label>Ville<input name="depotVille" [(ngModel)]="nouveauDepot.ville" required /></label>
        <label
          >Capacité<input
            name="depotCapacite"
            type="number"
            [(ngModel)]="nouveauDepot.capacite"
            min="0"
        /></label>
        <label
          >Catégorie
          <select name="depotCategorie" [(ngModel)]="nouveauDepot.categorie">
            <option value="ouvert">Ouvert à tous</option>
            <option value="reserve">Réservé</option>
            <option value="professionnel">Professionnel</option>
          </select>
        </label>
        <label
          >Mot de passe (réservé)<input
            name="depotMdp"
            type="password"
            [(ngModel)]="nouveauDepot.motDePasse"
        /></label>
        <label>Référent<input name="depotReferent" [(ngModel)]="nouveauDepot.referent" /></label>
        <label>Téléphone<input name="depotTel" [(ngModel)]="nouveauDepot.telephone" /></label>
        <label>Horaires<input name="depotHoraires" [(ngModel)]="nouveauDepot.horaires" /></label>
        <button class="bouton bouton--citron" type="submit">Créer le dépôt</button>
      </form>

      <h2 class="page-section">Dépôts ({{ depots().length }})</h2>
      <ul class="liste">
        @for (depot of depots(); track depot.id) {
          <li class="ligne">
            <span class="ligne__texte"
              ><strong>{{ depot.nom }}</strong
              ><span
                >{{ depot.ville }} · {{ depot.occupation }}/{{ depot.capacite ?? '∞' }} ·
                {{ depot.complet ? 'complet' : 'disponible' }}</span
              ></span
            >
            <button class="bouton" type="button" (click)="supprimerDepot(depot)">Supprimer</button>
          </li>
        } @empty {
          <li class="page-texte">Aucun dépôt.</li>
        }
      </ul>

      <h2 class="page-section">Tournées</h2>
      <form class="gestion__ligne" (ngSubmit)="creerTournee()">
        <input
          name="tourneeNom"
          placeholder="Nom long"
          [(ngModel)]="nouvelleTournee.nom"
          required
        />
        <input name="tourneeCourt" placeholder="Nom court" [(ngModel)]="nouvelleTournee.nomCourt" />
        <select name="tourneeJour" [(ngModel)]="nouvelleTournee.jourSemaine">
          <option [value]="2">Mardi</option>
          <option [value]="4">Jeudi</option>
          <option [value]="5">Vendredi</option>
        </select>
        <input name="tourneeCouleur" type="color" [(ngModel)]="nouvelleTournee.couleur" />
        <button class="bouton" type="submit">Créer la tournée</button>
      </form>
      <ul class="liste">
        @for (tournee of tournees(); track tournee.id) {
          <li class="ligne">
            <span class="ligne__texte"
              ><strong
                ><i class="pastille" [style.background]="tournee.couleur"></i> {{ tournee.nom }} ({{
                  tournee.nomCourt ?? '—'
                }})</strong
              ><span
                >Jour {{ tournee.jourSemaine }} · {{ tournee.arrets.length }} arrêt(s)</span
              ></span
            >
            <button class="bouton" type="button" (click)="selectionner(tournee)">
              Modifier l'ordre
            </button>
          </li>
        } @empty {
          <li class="page-texte">Aucune tournée.</li>
        }
      </ul>

      @if (selection(); as tournee) {
        <h2 class="page-section">Arrêts de {{ tournee.nom }} — glisser pour réordonner</h2>
        <div class="gestion__ligne">
          <select [(ngModel)]="depotAAjouter" name="depotAAjouter">
            <option value="">Ajouter un dépôt…</option>
            @for (depot of depotsDisponibles(); track depot.id) {
              <option [value]="depot.id">{{ depot.nom }}</option>
            }
          </select>
          <button class="bouton" type="button" (click)="ajouterArret()">Ajouter</button>
        </div>
        <div class="gestion__arrets" cdkDropList (cdkDropListDropped)="deplacer($event)">
          @for (arret of arrets(); track arret.depot.id) {
            <div class="ligne" cdkDrag>
              <span class="ligne__texte"
                ><strong>{{ arret.ordre }}. {{ arret.depot.nom }}</strong
                ><span>{{ arret.depot.ville }}</span></span
              >
              <button class="bouton" type="button" (click)="retirerArret(arret.depot.id)">
                Retirer
              </button>
            </div>
          } @empty {
            <p class="page-texte">Aucun arrêt.</p>
          }
        </div>
        <button class="bouton bouton--citron" type="button" (click)="enregistrerArrets()">
          Enregistrer l'ordre
        </button>
      }
    </section>
  `,
  styles: `
    .gestion {
      gap: 0.8rem;
    }
    .gestion__grille {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
    }
    .gestion__grille label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      color: var(--texte-doux);
      font-size: 0.75rem;
    }
    .gestion__ligne {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      align-items: center;
      margin: 0.5rem 0;
    }
    .gestion__arrets {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }
    input,
    select {
      padding: 0.5rem 0.6rem;
      border: 1px solid var(--bord-fort);
      border-radius: 10px;
      background: var(--verre-clair);
      color: var(--texte);
      font: inherit;
      min-width: 0;
    }
    .gestion__erreur {
      color: var(--ambre);
    }
    .gestion__ok {
      color: var(--citron);
    }
    .cdk-drag-preview {
      box-shadow: var(--ombre);
    }
    .cdk-drag-placeholder {
      opacity: 0.35;
    }
    @media (max-width: 700px) {
      .gestion__grille {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class GestionDepotsTournees {
  private readonly service = inject(GestionService);
  protected readonly depots = signal<Depot[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly selection = signal<Tournee | null>(null);
  protected readonly arrets = signal<Tournee['arrets']>([]);
  protected readonly erreur = signal('');
  protected readonly message = signal('');
  protected nouveauDepot = this.depotVide();
  protected nouvelleTournee = { nom: '', nomCourt: '', jourSemaine: 2, couleur: '#c8ec5a' };
  protected depotAAjouter = '';

  constructor() {
    void this.charger();
  }

  private async charger(): Promise<void> {
    try {
      this.depots.set(await this.service.depots());
      this.tournees.set(await this.service.tournees());
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
  protected depotsDisponibles(): Depot[] {
    const pris = new Set(this.arrets().map((a) => a.depot.id));
    return this.depots().filter((d) => !pris.has(d.id));
  }
  protected async creerDepot(): Promise<void> {
    try {
      await this.service.creerDepot({
        ...this.nouveauDepot,
        capacite: this.nouveauDepot.capacite || null,
        motDePasse: this.nouveauDepot.motDePasse || null,
      });
      this.nouveauDepot = this.depotVide();
      this.message.set('Dépôt créé.');
      await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
  protected async supprimerDepot(depot: Depot): Promise<void> {
    try {
      await this.service.supprimerDepot(depot.id);
      await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
  protected async creerTournee(): Promise<void> {
    try {
      await this.service.creerTournee({
        ...this.nouvelleTournee,
        nomCourt: this.nouvelleTournee.nomCourt || null,
      });
      this.nouvelleTournee = { nom: '', nomCourt: '', jourSemaine: 2, couleur: '#c8ec5a' };
      await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
  protected selectionner(tournee: Tournee): void {
    this.selection.set(tournee);
    this.arrets.set(tournee.arrets.map((a) => ({ ...a })));
  }
  protected ajouterArret(): void {
    const depot = this.depots().find((d) => d.id === this.depotAAjouter);
    if (!depot) return;
    this.arrets.update((arrets) => [
      ...arrets,
      {
        ordre: arrets.length + 1,
        depot: { id: depot.id, nom: depot.nom, ville: depot.ville, capacite: depot.capacite },
      },
    ]);
    this.depotAAjouter = '';
  }
  protected retirerArret(depotId: string): void {
    this.arrets.update((arrets) =>
      arrets.filter((a) => a.depot.id !== depotId).map((a, i) => ({ ...a, ordre: i + 1 })),
    );
  }
  protected deplacer(evenement: CdkDragDrop<Tournee['arrets']>): void {
    const arrets = [...this.arrets()];
    moveItemInArray(arrets, evenement.previousIndex, evenement.currentIndex);
    this.arrets.set(arrets.map((a, i) => ({ ...a, ordre: i + 1 })));
  }
  protected async enregistrerArrets(): Promise<void> {
    const tournee = this.selection();
    if (!tournee) return;
    try {
      await this.service.enregistrerArrets(
        tournee.id,
        this.arrets().map((a) => a.depot.id),
      );
      this.message.set('Ordre enregistré.');
      await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
  private depotVide() {
    return {
      nom: '',
      adresse: '',
      codePostal: '',
      ville: '',
      capacite: 0,
      categorie: 'ouvert' as const,
      motDePasse: '',
      referent: '',
      telephone: '',
      horaires: '',
    };
  }
}
