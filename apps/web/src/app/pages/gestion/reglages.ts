import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  GestionService,
  messageErreur,
  type Fermeture,
  type JardinReglages,
  type JourFerie,
  type Saison,
} from '../../core/gestion.service';

@Component({
  selector: 'app-reglages',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Réglages</p>
      <h1 class="page-titre">Fiche du jardin</h1>
      @if (erreur()) { <p class="gestion__erreur" role="alert">{{ erreur() }}</p> }
      @if (message()) { <p class="gestion__ok" role="status">{{ message() }}</p> }
      @if (chargement()) { <p class="page-texte">Chargement…</p> }
      <form class="gestion__grille" (ngSubmit)="enregistrer()">
        <label>Nom<input name="nom" [(ngModel)]="jardin.nom" required /></label>
        <label>Adresse<input name="adresse" [(ngModel)]="jardin.adresse" /></label>
        <label>Code postal<input name="cp" [(ngModel)]="jardin.codePostal" maxlength="5" required /></label>
        <label>Ville<input name="ville" [(ngModel)]="jardin.ville" required /></label>
        <label>SIRET<input name="siret" [(ngModel)]="jardin.siret" maxlength="14" /></label>
        <label>E-mail<input name="email" type="email" [(ngModel)]="jardin.email" /></label>
        <label>Téléphone<input name="tel" [(ngModel)]="jardin.telephone" /></label>
        <label>IBAN<input name="iban" [(ngModel)]="jardin.iban" /></label>
        <label>ICS<input name="ics" [(ngModel)]="jardin.ics" /></label>
        <label>Logo (URL)<input name="logo" [(ngModel)]="jardin.logoUrl" /></label>
        <label>Période d'adhésion
          <select name="periode" [(ngModel)]="jardin.periodeAdhesion">
            <option value="annee_civile">Année civile</option>
            <option value="avril_mars">1er avril → 31 mars</option>
          </select>
        </label>
        <label>Date charnière (MM-JJ)<input name="charniere" [(ngModel)]="jardin.dateCharniere" placeholder="10-01" /></label>
        <label>Tarif trimestriel<input name="trimestre" type="number" [(ngModel)]="jardin.tarifTrimestriel" min="0" /></label>
        <label class="gestion__case"><input name="tva" type="checkbox" [(ngModel)]="jardin.soumisTva" /> Soumis à la TVA</label>
        <button class="bouton bouton--citron" type="submit" [disabled]="envoi()">Enregistrer la fiche</button>
      </form>

      <h2 class="page-section">Saisons</h2>
      <ul class="liste">
        @for (saison of saisons(); track saison.id) {
          <li class="ligne">
            <span class="ligne__texte"><strong>{{ saison.nom }}</strong><span>{{ saison.debut }} → {{ saison.fin }}</span></span>
            <button class="bouton" type="button" (click)="supprimerSaison(saison)">Supprimer</button>
          </li>
        } @empty { <li class="page-texte">Aucune saison.</li> }
      </ul>
      <form class="gestion__ligne" (ngSubmit)="ajouterSaison()">
        <input name="saisonNom" placeholder="Nom (2027)" [(ngModel)]="nouvelleSaison.nom" required />
        <input name="saisonDebut" type="date" [(ngModel)]="nouvelleSaison.debut" required />
        <input name="saisonFin" type="date" [(ngModel)]="nouvelleSaison.fin" required />
        <button class="bouton" type="submit">Ajouter</button>
      </form>

      <h2 class="page-section">Semaines fermées</h2>
      <ul class="liste">
        @for (fermeture of fermetures(); track fermeture.id) {
          <li class="ligne">
            <span class="ligne__texte"><strong>{{ fermeture.date }}</strong><span>{{ fermeture.motif }}</span></span>
            <button class="bouton" type="button" (click)="supprimerFermeture(fermeture)">Supprimer</button>
          </li>
        } @empty { <li class="page-texte">Aucune fermeture.</li> }
      </ul>
      <form class="gestion__ligne" (ngSubmit)="ajouterFermeture()">
        <input name="fermetureDate" type="date" [(ngModel)]="nouvelleFermeture.date" required />
        <input name="fermetureMotif" placeholder="Motif" [(ngModel)]="nouvelleFermeture.motif" required />
        <button class="bouton" type="submit">Fermer la semaine</button>
      </form>

      <h2 class="page-section">Jours fériés Alsace-Moselle</h2>
      <ul class="liste">
        @for (ferie of joursFeries(); track ferie.date) {
          <li class="ligne"><span class="ligne__texte"><strong>{{ ferie.date }}</strong><span>{{ ferie.motif }}</span></span></li>
        }
      </ul>
    </section>
  `,
  styles: `
    .gestion { gap: .8rem; }
    .gestion__grille { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .65rem; }
    .gestion__grille label, .gestion__ligne { display: flex; flex-direction: column; gap: .25rem; color: var(--texte-doux); font-size: .75rem; }
    .gestion__ligne { flex-direction: row; align-items: center; flex-wrap: wrap; margin-top: .6rem; }
    input, select { min-width: 0; padding: .55rem .65rem; border: 1px solid var(--bord-fort); border-radius: 10px; background: var(--verre-clair); color: var(--texte); font: inherit; }
    .gestion__case { flex-direction: row; align-items: center; }
    .gestion__erreur { color: var(--ambre); }
    .gestion__ok { color: var(--citron); }
    @media (max-width: 700px) { .gestion__grille { grid-template-columns: 1fr; } }
  `,
})
export class Reglages {
  private readonly service = inject(GestionService);
  protected jardin: Partial<JardinReglages> = {};
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly fermetures = signal<Fermeture[]>([]);
  protected readonly joursFeries = signal<JourFerie[]>([]);
  protected nouvelleSaison = { nom: '', debut: '', fin: '' };
  protected nouvelleFermeture = { date: '', motif: '' };
  protected readonly chargement = signal(true);
  protected readonly envoi = signal(false);
  protected readonly erreur = signal('');
  protected readonly message = signal('');

  constructor() { void this.charger(); }

  private async charger(): Promise<void> {
    this.chargement.set(true);
    try {
      const donnees = await this.service.reglages();
      this.jardin = { ...donnees.jardin };
      this.saisons.set(donnees.saisons);
      this.fermetures.set(donnees.fermetures);
      this.joursFeries.set(donnees.joursFeries);
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
    finally { this.chargement.set(false); }
  }

  protected async enregistrer(): Promise<void> {
    this.envoi.set(true); this.erreur.set(''); this.message.set('');
    try {
      this.jardin = await this.service.majJardin(this.jardin);
      this.message.set('Fiche enregistrée.');
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
    finally { this.envoi.set(false); }
  }

  protected async ajouterSaison(): Promise<void> {
    if (!this.nouvelleSaison.nom || !this.nouvelleSaison.debut || !this.nouvelleSaison.fin) return;
    try {
      await this.service.creerSaison({ ...this.nouvelleSaison });
      this.nouvelleSaison = { nom: '', debut: '', fin: '' };
      await this.charger();
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async supprimerSaison(saison: Saison): Promise<void> {
    try { await this.service.supprimerSaison(saison.id); await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async ajouterFermeture(): Promise<void> {
    if (!this.nouvelleFermeture.date || !this.nouvelleFermeture.motif) return;
    try {
      await this.service.creerFermeture({ ...this.nouvelleFermeture });
      this.nouvelleFermeture = { date: '', motif: '' };
      await this.charger();
    } catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
  protected async supprimerFermeture(fermeture: Fermeture): Promise<void> {
    try { await this.service.supprimerFermeture(fermeture.id); await this.charger(); }
    catch (erreur) { this.erreur.set(messageErreur(erreur)); }
  }
}
