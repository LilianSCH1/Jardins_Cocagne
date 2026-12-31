import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  signal,
  type ElementRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Calendar, type EventDropArg, type EventInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import frLocale from '@fullcalendar/core/locales/fr';

import { GestionPage } from '../../core/gestion-page';
import { Skeleton, SkeletonLigne } from '../../layout/skeleton/skeleton';
import {
  messageErreur,
  type Abonnement,
  type FeuilleRoute,
  type Livraison,
  type Tournee,
} from '../../core/gestion.service';

@Component({
  selector: 'app-gestion-calendrier',
  imports: [FormsModule, Skeleton, SkeletonLigne],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page page-panneau gestion">
      <p class="page-surtitre">Gestion</p>
      <h1 class="page-titre">Calendrier et feuilles de route</h1>
      @if (erreur()) {
        <p class="gestion__erreur" role="alert">{{ erreur() }}</p>
      }
      @if (message()) {
        <p class="gestion__ok" role="status">{{ message() }}</p>
      }

      <div class="gestion__ligne">
        <select name="tournee" [(ngModel)]="tourneeId" (ngModelChange)="changerTournee()">
          <option value="">Toutes les tournées</option>
          @for (tournee of tournees(); track tournee.id) {
            <option [value]="tournee.id">{{ tournee.nom }}</option>
          }
        </select>
        <select name="abonnement" [(ngModel)]="abonnementId">
          <option value="">Générer un abonnement…</option>
          @for (abonnement of abonnements(); track abonnement.id) {
            <option [value]="abonnement.id">
              {{ abonnement.adherent.nom }} · {{ abonnement.produit.nom }}
            </option>
          }
        </select>
        <button class="bouton" type="button" [disabled]="!abonnementId" (click)="generer()">
          Générer
        </button>
        <input name="datePdf" type="date" [(ngModel)]="datePdf" />
        <button
          class="bouton"
          type="button"
          [disabled]="!tourneeId || !datePdf"
          (click)="pdfFeuille()"
        >
          Feuille de route PDF
        </button>
        <button class="bouton" type="button" [disabled]="!datePdf" (click)="pdfListe()">
          Liste PDF
        </button>
      </div>

      <div class="calendrier">
        <div #calendrier class="calendrier__cible"></div>
        @if (chargement()) {
          <div class="calendrier__squelette" role="status" aria-label="Chargement du calendrier">
            @for (n of casesCalendrier; track n) {
              <app-skeleton hauteur="4.4rem" rayon="10px" />
            }
          </div>
        }
      </div>

      <h2 class="page-section">Livraisons du jour sélectionné</h2>
      @if (chargement()) {
        <ul class="liste" aria-hidden="true">
          @for (n of [1, 2, 3]; track n) {
            <app-skeleton-ligne largeurTitre="45%" largeurDetail="35%" largeurAction="4.5rem" />
          }
        </ul>
      } @else {
        <ul class="liste">
          @for (livraison of livraisonsJour(); track livraison.id) {
            <li class="ligne">
              <span class="ligne__texte"
                ><strong
                  >{{ livraison.abonnement.adherent.prenom }}
                  {{ livraison.abonnement.adherent.nom }}</strong
                ><span
                  >{{ livraison.abonnement.produit.nom }} · {{ livraison.abonnement.depot.nom }}</span
                ></span
              >
              <span
                class="pastille"
                [style.background]="livraison.abonnement.tournee?.couleur ?? '#c8ec5a'"
                >{{ livraison.statut }}</span
              >
            </li>
          } @empty {
            <li class="page-texte">Aucune livraison à cette date.</li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .calendrier {
      position: relative;
      min-height: 440px;
      overflow: hidden;
      background: var(--verre-fort);
      border: 1px solid var(--bord);
      border-radius: var(--rayon-petit);
      padding: 0.5rem;
    }
    .calendrier__cible {
      min-height: 0;
    }
    .calendrier__squelette {
      position: absolute;
      inset: 0.75rem;
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 0.4rem;
      pointer-events: none;
    }
    :host ::ng-deep .fc {
      --fc-border-color: var(--bord);
      --fc-page-bg-color: transparent;
      --fc-neutral-bg-color: rgba(255, 255, 255, 0.04);
      --fc-today-bg-color: rgba(200, 236, 90, 0.12);
      --fc-button-bg-color: var(--verre-clair);
      --fc-button-border-color: var(--bord-fort);
      --fc-button-text-color: var(--texte);
      --fc-button-hover-bg-color: var(--verre-survol);
      --fc-button-hover-border-color: var(--bord-fort);
      --fc-button-active-bg-color: rgba(200, 236, 90, 0.15);
      --fc-button-active-border-color: rgba(200, 236, 90, 0.4);
      color: var(--texte);
      font-size: 0.72rem;
    }
    :host ::ng-deep .fc .fc-toolbar {
      flex-wrap: wrap;
      gap: 0.35rem;
      margin-bottom: 0.45rem;
    }
    :host ::ng-deep .fc .fc-toolbar-title {
      font-size: 0.95rem;
      font-weight: 600;
    }
    :host ::ng-deep .fc .fc-button {
      padding: 0.25rem 0.5rem;
      font-size: 0.7rem;
    }
    :host ::ng-deep .fc-toolbar-title,
    :host ::ng-deep .fc-col-header-cell-cushion,
    :host ::ng-deep .fc-daygrid-day-number {
      color: var(--texte);
    }
    :host ::ng-deep .fc .fc-col-header-cell-cushion {
      font-size: 0.68rem;
      padding: 0.25rem 0.15rem;
    }
    :host ::ng-deep .fc .fc-daygrid-day-number {
      font-size: 0.68rem;
      padding: 0.15rem 0.3rem;
    }
    :host ::ng-deep .fc .fc-daygrid-event {
      font-size: 0.62rem;
      padding: 1px 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    :host ::ng-deep .fc .fc-scrollgrid {
      border-radius: 8px;
      overflow: hidden;
    }
  `,
})
export class GestionCalendrier extends GestionPage {
  @ViewChild('calendrier', { static: true }) private readonly hote!: ElementRef<HTMLElement>;
  protected readonly abonnements = signal<Abonnement[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly livraisons = signal<Livraison[]>([]);
  protected tourneeId = '';
  protected abonnementId = '';
  protected datePdf = new Date().toISOString().slice(0, 10);
  protected readonly livraisonsJour = signal<Livraison[]>([]);
  protected readonly chargement = signal(true);
  protected readonly casesCalendrier = Array.from({ length: 35 }, (_, index) => index);
  private calendrier?: Calendar;

  constructor() {
    super();
    void this.charger();
  }

  protected async charger(): Promise<void> {
    try {
      const [abonnements, tournees, livraisons] = await Promise.all([
        this.service.abonnements(),
        this.service.tournees(),
        this.service.livraisons(),
      ]);
      this.abonnements.set(abonnements);
      this.tournees.set(tournees);
      this.livraisons.set(livraisons);
      this.majLivraisonsJour();
      this.rendre();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    } finally {
      this.chargement.set(false);
    }
  }

  protected async changerTournee(): Promise<void> {
    try {
      await this.rechargerLivraisons();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }

  private async rechargerLivraisons(): Promise<void> {
    const livraisons = await this.service.livraisons(
      this.tourneeId ? { tourneeId: this.tourneeId } : {},
    );
    this.livraisons.set(livraisons);
    this.majLivraisonsJour();
    this.rendre();
  }

  private majLivraisonsJour(): void {
    this.livraisonsJour.set(this.livraisons().filter((l) => l.date === this.datePdf));
  }

  private rendre(): void {
    this.calendrier?.destroy();
    this.calendrier = new Calendar(this.hote.nativeElement, {
      plugins: [dayGridPlugin, interactionPlugin],
      initialView: 'dayGridMonth',
      locale: frLocale,
      firstDay: 1,
      editable: true,
      height: 410,
      fixedWeekCount: false,
      showNonCurrentDates: false,
      dayMaxEvents: 2,
      headerToolbar: { left: 'prev,next', center: 'title', right: 'today' },
      buttonText: { today: "Aujourd'hui" },
      events: this.livraisons().map((livraison): EventInput => ({
        id: livraison.id,
        title: `${livraison.abonnement.adherent.prenom} ${livraison.abonnement.adherent.nom}`,
        start: livraison.date,
        backgroundColor: livraison.abonnement.tournee?.couleur ?? '#c8ec5a',
        borderColor: livraison.abonnement.tournee?.couleur ?? '#c8ec5a',
      })),
      eventDrop: (info) => void this.deplacer(info),
      dateClick: (info) => {
        this.datePdf = info.dateStr;
        this.majLivraisonsJour();
      },
    });
    this.calendrier.render();
  }

  private async deplacer(info: EventDropArg): Promise<void> {
    const date = info.event.startStr.slice(0, 10);
    try {
      await this.service.deplacerLivraison(info.event.id, date);
      this.message.set('Livraison déplacée.');
      await this.rechargerLivraisons();
    } catch (erreur) {
      info.revert();
      this.erreur.set(messageErreur(erreur));
    }
  }

  protected async generer(): Promise<void> {
    try {
      const resultat = await this.service.genererCalendrier(this.abonnementId);
      this.message.set(`${resultat.livraisons.length} livraisons placées.`);
      await this.rechargerLivraisons();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }

  protected async pdfFeuille(): Promise<void> {
    try {
      const feuille: FeuilleRoute = await this.service.feuilleDeRoute(this.tourneeId, this.datePdf);
      const { jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF();
      doc.text(`Feuille de route - ${feuille.tournee.nom} - ${feuille.date}`, 14, 16);
      autoTable(doc, {
        startY: 24,
        head: [['Ordre', 'Depot', 'Adresse', 'Paniers', 'Referent']],
        body: feuille.arrets.map((a) => [
          String(a.ordre),
          a.depot.nom,
          `${a.depot.adresse}, ${a.depot.codePostal} ${a.depot.ville}`,
          String(a.paniers),
          a.depot.referent ?? '',
        ]),
      });
      doc.save(
        `feuille-route-${feuille.tournee.nomCourt ?? feuille.tournee.id}-${feuille.date}.pdf`,
      );
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }

  protected async pdfListe(): Promise<void> {
    try {
      const livraisons = await this.service.livraisons({
        date: this.datePdf,
        ...(this.tourneeId ? { tourneeId: this.tourneeId } : {}),
      });
      const { jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF();
      doc.text(`Liste de preparation - ${this.datePdf}`, 14, 16);
      autoTable(doc, {
        startY: 24,
        head: [['Depot', 'Adherent', 'Panier', 'Tournee']],
        body: livraisons.map((l) => [
          l.abonnement.depot.nom,
          `${l.abonnement.adherent.prenom} ${l.abonnement.adherent.nom}`,
          l.abonnement.produit.nom,
          l.abonnement.tournee?.nom ?? '',
        ]),
      });
      doc.save(`liste-preparation-${this.datePdf}.pdf`);
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }
}
