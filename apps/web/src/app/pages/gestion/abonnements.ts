import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  GestionService,
  messageErreur,
  type Abonnement,
  type AdherentResume,
  type Depot,
  type Produit,
  type Saison,
  type Tournee,
} from '../../core/gestion.service';

@Component({
  selector: 'app-gestion-abonnements',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Paniers et abonnements</h1>
      @if (erreur()) { <p class="gestion__erreur" role="alert">{{ erreur() }}</p> }
      @if (message()) { <p class="gestion__ok" role="status">{{ message() }}</p> }

      <h2 class="page-section">Paniers</h2>
      <form class="gestion__ligne" (ngSubmit)="creerProduit()">
        <input name="produitNom" placeholder="Petit panier" [(ngModel)]="nouveauProduit.nom" required />
        <input name="produitPrix" type="number" placeholder="Prix" [(ngModel)]="nouveauProduit.prix" min="0" required />
        <button class="bouton" type="submit">Ajouter le panier</button>
      </form>
      <ul class="liste">
        @for (produit of produits(); track produit.id) { <li class="ligne"><span class="ligne__texte"><strong>{{ produit.nom }}</strong><span>{{ produit.prix }} € · {{ produit.actif ? 'actif' : 'inactif' }}</span></span></li> }
      </ul>

      <h2 class="page-section">Nouvel abonnement</h2>
      <form class="gestion__grille" (ngSubmit)="creerAbonnement()">
        <label>Adhérent<select name="aboAdherent" [(ngModel)]="nouvelAbonnement.adherentId" required><option value="">Choisir</option>@for (a of adherents(); track a.id) { <option [value]="a.id">{{ a.nom }} {{ a.prenom }}</option> }</select></label>
        <label>Panier<select name="aboProduit" [(ngModel)]="nouvelAbonnement.produitId" required><option value="">Choisir</option>@for (p of produits(); track p.id) { <option [value]="p.id">{{ p.nom }}</option> }</select></label>
        <label>Dépôt<select name="aboDepot" [(ngModel)]="nouvelAbonnement.depotId" required><option value="">Choisir</option>@for (d of depots(); track d.id) { <option [value]="d.id" [disabled]="d.complet">{{ d.nom }} ({{ d.occupation }}/{{ d.capacite ?? '∞' }})</option> }</select></label>
        <label>Tournée<select name="aboTournee" [(ngModel)]="nouvelAbonnement.tourneeId" required><option value="">Choisir</option>@for (t of tournees(); track t.id) { <option [value]="t.id">{{ t.nom }}</option> }</select></label>
        <label>Saison<select name="aboSaison" [(ngModel)]="nouvelAbonnement.saisonId" required><option value="">Choisir</option>@for (s of saisons(); track s.id) { <option [value]="s.id">{{ s.nom }}</option> }</select></label>
        <label>Fréquence<select name="aboFrequence" [(ngModel)]="nouvelAbonnement.frequence"><option value="hebdomadaire">Chaque semaine</option><option value="quinzaine">Tous les 15 jours</option></select></label>
        <label>Début<input name="aboDebut" type="date" [(ngModel)]="nouvelAbonnement.debut" required /></label>
        <label>Fin<input name="aboFin" type="date" [(ngModel)]="nouvelAbonnement.fin" /></label>
        <label>Nombre de livraisons<input name="aboNombre" type="number" [(ngModel)]="nouvelAbonnement.nombreLivraisons" min="1" required /></label>
        <label>Parité quinzaine<select name="aboParite" [(ngModel)]="nouvelAbonnement.parite"><option [ngValue]="null">Automatique</option><option [ngValue]="0">Semaine paire</option><option [ngValue]="1">Semaine impaire</option></select></label>
        <button class="bouton bouton--citron" type="submit">Créer l'abonnement</button>
      </form>

      <h2 class="page-section">Abonnements ({{ abonnements().length }})</h2>
      <ul class="liste">
        @for (abonnement of abonnements(); track abonnement.id) {
          <li class="ligne">
            <span class="ligne__texte">
              <strong>{{ abonnement.adherent.prenom }} {{ abonnement.adherent.nom }} · {{ abonnement.produit.nom }}</strong>
              <span>{{ abonnement.depot.nom }} · {{ abonnement.tournee?.nom ?? 'sans tournée' }} · {{ abonnement.frequence }} · {{ abonnement.livraisonsGenerees }}/{{ abonnement.nombreLivraisons }} livraisons</span>
            </span>
            <button class="bouton" type="button" (click)="generer(abonnement)">Générer le calendrier</button>
          </li>
        } @empty { <li class="page-texte">Aucun abonnement.</li> }
      </ul>
    </section>
  `,
  styles: `
    .gestion { gap: .8rem; }
    .gestion__grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
    .gestion__grille label { display: flex; flex-direction: column; gap: .25rem; color: var(--texte-doux); font-size: .75rem; }
    .gestion__ligne { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; margin: .5rem 0; }
    input, select { padding: .5rem .6rem; border: 1px solid var(--bord-fort); border-radius: 10px; background: var(--verre-clair); color: var(--texte); font: inherit; min-width: 0; }
    .gestion__erreur { color: var(--ambre); } .gestion__ok { color: var(--citron); }
    @media (max-width: 700px) { .gestion__grille { grid-template-columns: 1fr; } }
  `,
})
export class GestionAbonnements {
  private readonly service = inject(GestionService);
  protected readonly abonnements = signal<Abonnement[]>([]);
  protected readonly adherents = signal<AdherentResume[]>([]);
  protected readonly produits = signal<Produit[]>([]);
  protected readonly depots = signal<Depot[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly erreur = signal('');
  protected readonly message = signal('');
  protected nouveauProduit = { nom: '', prix: 0 };
  protected nouvelAbonnement = {
    adherentId: '', produitId: '', depotId: '', tourneeId: '', saisonId: '',
    frequence: 'hebdomadaire' as 'hebdomadaire' | 'quinzaine',
    debut: '', fin: '', nombreLivraisons: 25, parite: null as number | null,
  };

  constructor() { void this.charger(); }

  private async charger(): Promise<void> {
    try {
      const [abonnements, adherents, produits, depots, tournees, reglages] = await Promise.all([
        this.service.abonnements(), this.service.adherents(), this.service.produits(),
        this.service.depots(), this.service.tournees(), this.service.reglages(),
      ]);
      this.abonnements.set(abonnements); this.adherents.set(adherents); this.produits.set(produits);
      this.depots.set(depots); this.tournees.set(tournees); this.saisons.set(reglages.saisons);
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async creerProduit(): Promise<void> {
    try { await this.service.creerProduit(this.nouveauProduit.nom, Number(this.nouveauProduit.prix)); this.nouveauProduit = { nom: '', prix: 0 }; await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async creerAbonnement(): Promise<void> {
    try {
      await this.service.creerAbonnement({ ...this.nouvelAbonnement, fin: this.nouvelAbonnement.fin || null });
      this.message.set('Abonnement créé.'); await this.charger();
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async generer(abonnement: Abonnement): Promise<void> {
    try { await this.service.genererCalendrier(abonnement.id); this.message.set('Calendrier généré.'); await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
}
