import { DragDropModule, moveItemInArray, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { GestionPage } from '../../core/gestion-page';
import { messageErreur, type Depot, type Tournee } from '../../core/gestion.service';
import { SkeletonLigne } from '../../layout/skeleton/skeleton';

@Component({
  selector: 'app-gestion-tournees',
  imports: [FormsModule, DragDropModule, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Tournées</h1>
      @if (erreur()) { <p class="gestion__erreur" role="alert">{{ erreur() }}</p> }
      @if (message()) { <p class="gestion__ok" role="status">{{ message() }}</p> }

      <h2 class="page-section">Nouvelle tournée</h2>
      <form class="gestion__ligne" (ngSubmit)="creerTournee()">
        <input name="tourneeNom" placeholder="Nom long" [(ngModel)]="nouvelleTournee.nom" required />
        <input name="tourneeCourt" placeholder="Nom court" [(ngModel)]="nouvelleTournee.nomCourt" />
        <select name="tourneeJour" [(ngModel)]="nouvelleTournee.jourSemaine">
          <option [value]="2">Mardi</option>
          <option [value]="4">Jeudi</option>
          <option [value]="5">Vendredi</option>
        </select>
        <input name="tourneeCouleur" type="color" [(ngModel)]="nouvelleTournee.couleur" />
        <button class="bouton" type="submit">Créer la tournée</button>
      </form>

      <h2 class="page-section">Tournées @if (!chargement()) { ({{ tournees().length }}) }</h2>
      @if (chargement()) {
        <ul class="liste" role="status" aria-label="Chargement des tournées">
          @for (n of [1, 2, 3]; track n) {
            <app-skeleton-ligne largeurTitre="45%" largeurDetail="35%" largeurAction="7.5rem" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (tournee of tournees(); track tournee.id) {
            <li class="ligne" [class.ligne--active]="selection()?.id === tournee.id">
              <span class="ligne__texte">
                <strong>
                  <i class="pastille" [style.background]="tournee.couleur"></i>
                  {{ tournee.nom }} ({{ tournee.nomCourt ?? '—' }})
                </strong>
                <span>Jour {{ tournee.jourSemaine }} · {{ tournee.arrets.length }} arrêt(s)</span>
              </span>
              <button class="bouton" type="button" (click)="selectionner(tournee)">
                Modifier l'ordre
              </button>
            </li>
          } @empty { <li class="page-texte">Aucune tournée.</li> }
        </ul>
      }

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
              <span class="ligne__texte">
                <strong>{{ arret.ordre }}. {{ arret.depot.nom }}</strong>
                <span>{{ arret.depot.ville }}</span>
              </span>
              <button class="bouton bouton--danger" type="button" (click)="retirerArret(arret.depot.id)">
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
})
export class GestionTournees extends GestionPage {
  protected readonly depots = signal<Depot[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly selection = signal<Tournee | null>(null);
  protected readonly arrets = signal<Tournee['arrets']>([]);
  protected readonly chargement = signal(true);
  protected nouvelleTournee = { nom: '', nomCourt: '', jourSemaine: 2, couleur: '#c8ec5a' };
  protected depotAAjouter = '';

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      const [depots, tournees] = await Promise.all([this.service.depots(), this.service.tournees()]);
      this.depots.set(depots);
      this.tournees.set(tournees);
      const selection = this.selection();
      if (selection) {
        const miseAJour = tournees.find((tournee) => tournee.id === selection.id) ?? null;
        this.selection.set(miseAJour);
        if (miseAJour) this.arrets.set(miseAJour.arrets.map((arret) => ({ ...arret })));
      }
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected depotsDisponibles(): Depot[] {
    const pris = new Set(this.arrets().map((a) => a.depot.id));
    return this.depots().filter((d) => !pris.has(d.id));
  }

  protected async creerTournee(): Promise<void> {
    await this.lancer(async () => {
      await this.service.creerTournee({
        ...this.nouvelleTournee,
        nomCourt: this.nouvelleTournee.nomCourt || null,
      });
      this.nouvelleTournee = { nom: '', nomCourt: '', jourSemaine: 2, couleur: '#c8ec5a' };
    }, 'Tournée créée.');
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
    await this.lancer(
      () =>
        this.service.enregistrerArrets(
          tournee.id,
          this.arrets().map((a) => a.depot.id),
        ),
      'Ordre enregistré.',
    );
  }
}
