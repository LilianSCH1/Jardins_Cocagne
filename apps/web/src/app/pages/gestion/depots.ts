import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { GestionPage } from '../../core/gestion-page';
import { messageErreur, type Depot } from '../../core/gestion.service';
import { SkeletonLigne } from '../../layout/skeleton/skeleton';

@Component({
  selector: 'app-gestion-depots',
  imports: [FormsModule, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Dépôts</h1>
      @if (erreur()) { <p class="gestion__erreur" role="alert">{{ erreur() }}</p> }
      @if (message()) { <p class="gestion__ok" role="status">{{ message() }}</p> }

      <h2 class="page-section">Nouveau dépôt</h2>
      <form class="gestion__grille" (ngSubmit)="creerDepot()">
        <label>Nom<input name="depotNom" [(ngModel)]="nouveauDepot.nom" required /></label>
        <label>Adresse<input name="depotAdresse" [(ngModel)]="nouveauDepot.adresse" required /></label>
        <label>Code postal
          <input name="depotCp" [(ngModel)]="nouveauDepot.codePostal" maxlength="5" required />
        </label>
        <label>Ville<input name="depotVille" [(ngModel)]="nouveauDepot.ville" required /></label>
        <label>Capacité
          <input name="depotCapacite" type="number" [(ngModel)]="nouveauDepot.capacite" min="0" />
        </label>
        <label>Catégorie
          <select name="depotCategorie" [(ngModel)]="nouveauDepot.categorie">
            <option value="ouvert">Ouvert à tous</option>
            <option value="reserve">Réservé</option>
            <option value="professionnel">Professionnel</option>
          </select>
        </label>
        <label>Mot de passe (réservé)
          <input name="depotMdp" type="password" [(ngModel)]="nouveauDepot.motDePasse" />
        </label>
        <label>Référent<input name="depotReferent" [(ngModel)]="nouveauDepot.referent" /></label>
        <label>Téléphone<input name="depotTel" [(ngModel)]="nouveauDepot.telephone" /></label>
        <label>Horaires<input name="depotHoraires" [(ngModel)]="nouveauDepot.horaires" /></label>
        <button class="bouton bouton--citron" type="submit">Créer le dépôt</button>
      </form>

      <h2 class="page-section">Dépôts @if (!chargement()) { ({{ depots().length }}) }</h2>
      @if (chargement()) {
        <ul class="liste" role="status" aria-label="Chargement des dépôts">
          @for (n of [1, 2, 3]; track n) {
            <app-skeleton-ligne largeurTitre="40%" largeurDetail="55%" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (depot of depots(); track depot.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>{{ depot.nom }}</strong>
                <span>
                  {{ depot.ville }} · {{ depot.occupation }}/{{ depot.capacite ?? '∞' }} ·
                  {{ depot.complet ? 'complet' : 'disponible' }}
                </span>
              </span>
              <button class="bouton bouton--danger" type="button" (click)="supprimerDepot(depot)">
                Supprimer
              </button>
            </li>
          } @empty { <li class="page-texte">Aucun dépôt.</li> }
        </ul>
      }
    </section>
  `,
})
export class GestionDepots extends GestionPage {
  protected readonly depots = signal<Depot[]>([]);
  protected readonly chargement = signal(true);
  protected nouveauDepot = this.depotVide();

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      this.depots.set(await this.service.depots());
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async creerDepot(): Promise<void> {
    await this.lancer(async () => {
      await this.service.creerDepot({
        ...this.nouveauDepot,
        capacite: this.nouveauDepot.capacite || null,
        motDePasse: this.nouveauDepot.motDePasse || null,
      });
      this.nouveauDepot = this.depotVide();
    }, 'Dépôt créé.');
  }

  protected async supprimerDepot(depot: Depot): Promise<void> {
    if (!this.confirmer(`Supprimer le dépôt ${depot.nom} ?`)) return;
    await this.lancer(() => this.service.supprimerDepot(depot.id), 'Dépôt supprimé.');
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
