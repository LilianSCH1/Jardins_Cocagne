import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { GestionPage } from '../../core/gestion-page';
import {
  messageErreur,
  type Fermeture,
  type JardinReglages,
  type JourFerie,
  type Saison,
} from '../../core/gestion.service';
import { Skeleton, SkeletonLigne } from '../../layout/skeleton/skeleton';

@Component({
  selector: 'app-reglages',
  imports: [FormsModule, Skeleton, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Réglages</p>
      <h1 class="page-titre">Fiche du jardin</h1>
      @if (erreur()) {
        <p class="gestion__erreur" role="alert">{{ erreur() }}</p>
      }
      @if (message()) {
        <p class="gestion__ok" role="status">{{ message() }}</p>
      }

      @if (chargement()) {
        <div class="gestion__squelette" role="status" aria-label="Chargement des réglages">
          <div class="gestion__grille">
            @for (n of [1, 2, 3, 4, 5, 6, 7, 8]; track n) {
              <div class="gestion__champ-squelette">
                <app-skeleton largeur="35%" hauteur="0.7rem" />
                <app-skeleton largeur="100%" hauteur="2.15rem" rayon="10px" />
              </div>
            }
          </div>
          <ul class="liste" aria-hidden="true">
            @for (n of [1, 2, 3]; track n) {
              <app-skeleton-ligne [avecAction]="false" largeurTitre="40%" largeurDetail="55%" />
            }
          </ul>
        </div>
      } @else {
        <form class="gestion__grille" (ngSubmit)="enregistrer()">
          <label>Nom<input name="nom" [(ngModel)]="jardin.nom" required /></label>
          <label
            >Raison sociale
            <input name="raisonSociale" [(ngModel)]="jardin.raisonSociale" />
          </label>
          <label
            >Siège social
            <input name="siegeSocial" [(ngModel)]="jardin.siegeSocial" />
          </label>
          <label
            >Adresse de gestion
            <input name="adresseGestion" [(ngModel)]="jardin.adresseGestion" />
          </label>
          <label>Adresse<input name="adresse" [(ngModel)]="jardin.adresse" /></label>
          <label
            >Code postal
            <input name="cp" [(ngModel)]="jardin.codePostal" maxlength="5" required />
          </label>
          <label>Ville<input name="ville" [(ngModel)]="jardin.ville" required /></label>
          <label>SIRET<input name="siret" [(ngModel)]="jardin.siret" maxlength="14" /></label>
          <label>E-mail<input name="email" type="email" [(ngModel)]="jardin.email" /></label>
          <label>Téléphone<input name="tel" [(ngModel)]="jardin.telephone" /></label>
          <label>Contact<input name="contact" [(ngModel)]="jardin.contact" /></label>
          <label>Site web<input name="siteWeb" [(ngModel)]="jardin.siteWeb" /></label>
          <label>IBAN<input name="iban" [(ngModel)]="jardin.iban" /></label>
          <label>BIC<input name="bic" [(ngModel)]="jardin.bic" maxlength="11" /></label>
          <label>ICS<input name="ics" [(ngModel)]="jardin.ics" /></label>
          <label>Logo (URL)<input name="logo" [(ngModel)]="jardin.logoUrl" /></label>
          <label
            >Période d'adhésion
            <select name="periode" [(ngModel)]="jardin.periodeAdhesion">
              <option value="annee_civile">Année civile</option>
              <option value="avril_mars">1er avril → 31 mars</option>
            </select>
          </label>
          <label
            >Date charnière (MM-JJ)
            <input name="charniere" [(ngModel)]="jardin.dateCharniere" placeholder="10-01" />
          </label>
          <label
            >Tarif trimestriel
            <input name="trimestre" type="number" [(ngModel)]="jardin.tarifTrimestriel" min="0" />
          </label>
          <label
            >Part réseau
            <input name="partReseau" type="number" [(ngModel)]="jardin.partReseau" min="0" />
          </label>
          <label class="gestion__case">
            <input name="tva" type="checkbox" [(ngModel)]="jardin.soumisTva" />
            Soumis à la TVA
          </label>
          <button class="bouton bouton--citron" type="submit" [disabled]="envoi()">
            Enregistrer la fiche
          </button>
        </form>

        <h2 class="page-section">Saisons</h2>
        <ul class="liste">
          @for (saison of saisons(); track saison.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>{{ saison.nom }}</strong>
                <span>{{ saison.debut }} → {{ saison.fin }}</span>
              </span>
              <button class="bouton bouton--danger" type="button" (click)="supprimerSaison(saison)">
                Supprimer
              </button>
            </li>
          } @empty {
            <li class="page-texte">Aucune saison.</li>
          }
        </ul>
        <form class="gestion__ligne" (ngSubmit)="ajouterSaison()">
          <input
            name="saisonNom"
            placeholder="Nom (2027)"
            [(ngModel)]="nouvelleSaison.nom"
            required
          />
          <input name="saisonDebut" type="date" [(ngModel)]="nouvelleSaison.debut" required />
          <input name="saisonFin" type="date" [(ngModel)]="nouvelleSaison.fin" required />
          <button class="bouton" type="submit">Ajouter</button>
        </form>

        <h2 class="page-section">Fermetures et jours fériés</h2>
        <ul class="liste">
          @for (fermeture of fermetures(); track fermeture.id) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>
                  {{
                    fermeture.dateDebut === fermeture.dateFin
                      ? fermeture.dateDebut
                      : fermeture.dateDebut + ' → ' + fermeture.dateFin
                  }}
                </strong>
                <span>{{ libelleFermeture(fermeture.type) }} · {{ fermeture.motif }}</span>
              </span>
              <button
                class="bouton bouton--danger"
                type="button"
                (click)="supprimerFermeture(fermeture)"
              >
                Supprimer
              </button>
            </li>
          } @empty {
            <li class="page-texte">Aucune fermeture.</li>
          }
        </ul>
        <form class="gestion__ligne" (ngSubmit)="ajouterFermeture()">
          <input
            name="fermetureDebut"
            type="date"
            [(ngModel)]="nouvelleFermeture.dateDebut"
            required
          />
          <input name="fermetureFin" type="date" [(ngModel)]="nouvelleFermeture.dateFin" />
          <select name="fermetureType" [(ngModel)]="nouvelleFermeture.type">
            <option value="fermeture">Semaine fermée</option>
            <option value="ferie">Jour férié</option>
            <option value="exceptionnelle">Fermeture exceptionnelle</option>
          </select>
          <input
            name="fermetureMotif"
            placeholder="Motif"
            [(ngModel)]="nouvelleFermeture.motif"
            required
          />
          <button class="bouton" type="submit">Ajouter</button>
        </form>

        <h2 class="page-section">Jours fériés Alsace-Moselle</h2>
        <ul class="liste">
          @for (ferie of joursFeries(); track ferie.date) {
            <li class="ligne">
              <span class="ligne__texte">
                <strong>{{ ferie.date }}</strong>
                <span>{{ ferie.motif }}</span>
              </span>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class Reglages extends GestionPage {
  protected jardin: Partial<JardinReglages> = {};
  protected readonly saisons = signal<Saison[]>([]);
  protected readonly fermetures = signal<Fermeture[]>([]);
  protected readonly joursFeries = signal<JourFerie[]>([]);
  protected nouvelleSaison = { nom: '', debut: '', fin: '' };
  protected nouvelleFermeture = {
    dateDebut: '',
    dateFin: '',
    type: 'fermeture' as 'ferie' | 'fermeture' | 'exceptionnelle',
    motif: '',
  };
  protected readonly chargement = signal(true);
  protected readonly envoi = signal(false);

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      const donnees = await this.service.reglages();
      this.jardin = { ...donnees.jardin };
      this.saisons.set(donnees.saisons);
      this.fermetures.set(donnees.fermetures);
      this.joursFeries.set(donnees.joursFeries);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async enregistrer(): Promise<void> {
    this.envoi.set(true);
    await this.lancer(
      async () => {
        this.jardin = await this.service.majJardin(this.jardin);
      },
      'Fiche enregistrée.',
      false,
    );
    this.envoi.set(false);
  }

  protected async ajouterSaison(): Promise<void> {
    if (!this.nouvelleSaison.nom || !this.nouvelleSaison.debut || !this.nouvelleSaison.fin) return;
    await this.lancer(async () => {
      await this.service.creerSaison({ ...this.nouvelleSaison });
      this.nouvelleSaison = { nom: '', debut: '', fin: '' };
    }, 'Saison ajoutée.');
  }

  protected async supprimerSaison(saison: Saison): Promise<void> {
    if (!this.confirmer(`Supprimer la saison ${saison.nom} ?`)) return;
    await this.lancer(() => this.service.supprimerSaison(saison.id), 'Saison supprimée.');
  }

  protected async ajouterFermeture(): Promise<void> {
    if (!this.nouvelleFermeture.dateDebut || !this.nouvelleFermeture.motif) return;
    await this.lancer(async () => {
      await this.service.creerFermeture({
        dateDebut: this.nouvelleFermeture.dateDebut,
        dateFin: this.nouvelleFermeture.dateFin || this.nouvelleFermeture.dateDebut,
        type: this.nouvelleFermeture.type,
        motif: this.nouvelleFermeture.motif,
      });
      this.nouvelleFermeture = { dateDebut: '', dateFin: '', type: 'fermeture', motif: '' };
    }, 'Fermeture ajoutée.');
  }

  protected async supprimerFermeture(fermeture: Fermeture): Promise<void> {
    if (!this.confirmer(`Supprimer la fermeture du ${fermeture.dateDebut} ?`)) return;
    await this.lancer(() => this.service.supprimerFermeture(fermeture.id), 'Fermeture supprimée.');
  }

  protected libelleFermeture(type: Fermeture['type']): string {
    return type === 'ferie'
      ? 'Jour férié'
      : type === 'exceptionnelle'
        ? 'Exceptionnelle'
        : 'Semaine fermée';
  }
}
