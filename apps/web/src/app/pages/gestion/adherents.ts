import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  GestionService,
  messageErreur,
  type AdherentResume,
  type Adhesion,
  type Categorie,
  type Saison,
  type TypeAdhesion,
} from '../../core/gestion.service';

@Component({
  selector: 'app-gestion-adherents',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Adhérents</h1>
      @if (erreur()) { <p class="gestion__erreur" role="alert">{{ erreur() }}</p> }
      @if (message()) { <p class="gestion__ok" role="status">{{ message() }}</p> }

      <h2 class="page-section">Nouvel adhérent</h2>
      <form class="gestion__grille" (ngSubmit)="creerAdherent()">
        <label>Nom<input name="nom" [(ngModel)]="nouvelAdherent.nom" required /></label>
        <label>Prénom<input name="prenom" [(ngModel)]="nouvelAdherent.prenom" required /></label>
        <label>E-mail<input name="email" type="email" [(ngModel)]="nouvelAdherent.email" /></label>
        <label>Téléphone<input name="tel" [(ngModel)]="nouvelAdherent.telephone" /></label>
        <label>Adresse<input name="adresse" [(ngModel)]="nouvelAdherent.adresse" /></label>
        <label>Code postal<input name="cp" [(ngModel)]="nouvelAdherent.codePostal" maxlength="5" required /></label>
        <label>Ville<input name="ville" [(ngModel)]="nouvelAdherent.ville" required /></label>
        <label>Catégorie
          <select name="categorie" [(ngModel)]="nouvelAdherent.categorieId">
            <option value="">Aucune</option>
            @for (categorie of categories(); track categorie.id) { <option [value]="categorie.id">{{ categorie.nom }}</option> }
          </select>
        </label>
        <button class="bouton bouton--citron" type="submit">Créer l'adhérent</button>
      </form>

      <div class="gestion__deux">
        <form class="gestion__carte" (ngSubmit)="creerCategorie()">
          <h2 class="page-section">Catégories</h2>
          <div class="gestion__ligne"><input name="catNom" placeholder="Nom" [(ngModel)]="nouvelleCategorie" /><button class="bouton" type="submit">Ajouter</button></div>
          <ul class="liste">@for (categorie of categories(); track categorie.id) { <li class="ligne"><span>{{ categorie.nom }}</span></li> }</ul>
        </form>
        <form class="gestion__carte" (ngSubmit)="creerType()">
          <h2 class="page-section">Types d'adhésion</h2>
          <div class="gestion__ligne"><input name="typeNom" placeholder="Nom" [(ngModel)]="nouveauType.nom" /><input name="typeMontant" type="number" placeholder="Montant" [(ngModel)]="nouveauType.montant" /><button class="bouton" type="submit">Ajouter</button></div>
          <ul class="liste">@for (type of types(); track type.id) { <li class="ligne"><span>{{ type.nom }}</span><strong>{{ type.montant }} €</strong></li> }</ul>
        </form>
      </div>

      <h2 class="page-section">Liste ({{ adherents().length }})</h2>
      <ul class="liste">
        @for (adherent of adherents(); track adherent.id) {
          <li class="ligne">
            <span class="ligne__texte"><strong>{{ adherent.prenom }} {{ adherent.nom }}</strong><span>{{ adherent.ville }} · {{ adherent.categorie?.nom ?? 'sans catégorie' }}</span></span>
            <button class="bouton" type="button" (click)="supprimerAdherent(adherent)">Supprimer</button>
          </li>
        } @empty { <li class="page-texte">Aucun adhérent.</li> }
      </ul>

      <h2 class="page-section">Adhésions</h2>
      <form class="gestion__ligne" (ngSubmit)="creerAdhesion()">
        <select name="adherentAdhesion" [(ngModel)]="adhesion.adherentId" required>
          <option value="">Adhérent</option>
          @for (adherent of adherents(); track adherent.id) { <option [value]="adherent.id">{{ adherent.nom }} {{ adherent.prenom }}</option> }
        </select>
        <select name="typeAdhesion" [(ngModel)]="adhesion.typeAdhesionId" required>
          <option value="">Type</option>
          @for (type of types(); track type.id) { <option [value]="type.id">{{ type.nom }}</option> }
        </select>
        <select name="saisonAdhesion" [(ngModel)]="adhesion.saisonId" required>
          <option value="">Saison</option>
          @for (saison of saisons(); track saison.id) { <option [value]="saison.id">{{ saison.nom }}</option> }
        </select>
        <input name="payeeLe" type="date" [(ngModel)]="adhesion.payeeLe" />
        <button class="bouton" type="submit">Enregistrer</button>
      </form>
      <ul class="liste">
        @for (item of adhesions(); track item.id) {
          <li class="ligne"><span class="ligne__texte"><strong>{{ item.adherent?.prenom }} {{ item.adherent?.nom }}</strong><span>{{ item.saison.nom }} · {{ item.typeAdhesion.nom }} · {{ item.montant ?? item.typeAdhesion.montant }} €</span></span></li>
        } @empty { <li class="page-texte">Aucune adhésion.</li> }
      </ul>
    </section>
  `,
  styles: `
    .gestion { gap: .8rem; }
    .gestion__grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
    .gestion__grille label { display: flex; flex-direction: column; gap: .25rem; color: var(--texte-doux); font-size: .75rem; }
    .gestion__ligne { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; margin: .5rem 0; }
    .gestion__deux { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
    .gestion__carte { border: 1px solid var(--bord); border-radius: var(--rayon-petit); padding: .7rem; }
    input, select { padding: .5rem .6rem; border: 1px solid var(--bord-fort); border-radius: 10px; background: var(--verre-clair); color: var(--texte); font: inherit; min-width: 0; }
    .gestion__erreur { color: var(--ambre); } .gestion__ok { color: var(--citron); }
    @media (max-width: 700px) { .gestion__grille, .gestion__deux { grid-template-columns: 1fr; } }
  `,
})
export class GestionAdherents {
  private readonly service = inject(GestionService);
  protected readonly adherents = signal<AdherentResume[]>([]);
  protected readonly categories = signal<Categorie[]>([]);
  protected readonly types = signal<TypeAdhesion[]>([]);
  protected readonly adhesions = signal<Adhesion[]>([]);
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly erreur = signal('');
  protected readonly message = signal('');
  protected nouvelAdherent = this.adherentVide();
  protected nouvelleCategorie = '';
  protected nouveauType = { nom: '', montant: 0 };
  protected adhesion = { adherentId: '', typeAdhesionId: '', saisonId: '', payeeLe: '' };

  constructor() { void this.charger(); }

  private async charger(): Promise<void> {
    try {
      const [adherents, categories, types, adhesions, reglages] = await Promise.all([
        this.service.adherents(), this.service.categories(), this.service.typesAdhesion(),
        this.service.adhesions(), this.service.reglages(),
      ]);
      this.adherents.set(adherents); this.categories.set(categories); this.types.set(types);
      this.adhesions.set(adhesions); this.saisons.set(reglages.saisons);
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }

  protected async creerAdherent(): Promise<void> {
    try {
      await this.service.creerAdherent({ ...this.nouvelAdherent, categorieId: this.nouvelAdherent.categorieId || null });
      this.nouvelAdherent = this.adherentVide();
      this.message.set('Adhérent créé.'); await this.charger();
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async supprimerAdherent(adherent: AdherentResume): Promise<void> {
    try { await this.service.supprimerAdherent(adherent.id); await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async creerCategorie(): Promise<void> {
    if (!this.nouvelleCategorie.trim()) return;
    try { await this.service.creerCategorie(this.nouvelleCategorie.trim()); this.nouvelleCategorie = ''; await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async creerType(): Promise<void> {
    if (!this.nouveauType.nom.trim()) return;
    try { await this.service.creerTypeAdhesion(this.nouveauType.nom.trim(), Number(this.nouveauType.montant)); this.nouveauType = { nom: '', montant: 0 }; await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async creerAdhesion(): Promise<void> {
    try { await this.service.creerAdhesion({ ...this.adhesion, payeeLe: this.adhesion.payeeLe || null }); this.adhesion = { adherentId: '', typeAdhesionId: '', saisonId: '', payeeLe: '' }; this.message.set('Adhésion enregistrée.'); await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  private adherentVide() {
    return { nom: '', prenom: '', email: '', telephone: '', adresse: '', codePostal: '', ville: '', categorieId: '' };
  }
}
