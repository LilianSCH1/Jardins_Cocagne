import {
  ChangeDetectionStrategy,
  Component,
  ViewChild,
  inject,
  signal,
  type ElementRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Calendar, type EventDropArg, type EventInput } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import frLocale from '@fullcalendar/core/locales/fr';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import {
  GestionService,
  messageErreur,
  type Abonnement,
  type FeuilleRoute,
  type Livraison,
  type Tournee,
} from '../../core/gestion.service';

@Component({
  selector: 'app-gestion-calendrier',
  imports: [FormsModule],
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

      <div #calendrier class="calendrier"></div>

      <h2 class="page-section">Livraisons du jour sélectionné</h2>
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
    </section>
  `,
  styles: `
    .gestion {
      gap: 0.8rem;
    }
    .gestion__ligne {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      align-items: center;
      margin: 0.5rem 0;
    }
    .calendrier {
      min-height: 560px;
      background: var(--verre-fort);
      border: 1px solid var(--bord);
      border-radius: var(--rayon-petit);
      padding: 0.5rem;
    }
    input,
    select {
      padding: 0.5rem 0.6rem;
      border: 1px solid var(--bord-fort);
      border-radius: 10px;
      background: var(--verre-clair);
      color: var(--texte);
      font: inherit;
    }
    .gestion__erreur {
      color: var(--ambre);
    }
    .gestion__ok {
      color: var(--citron);
    }
    :host ::ng-deep .fc {
      --fc-border-color: var(--bord);
      --fc-page-bg-color: transparent;
      --fc-neutral-bg-color: rgba(255, 255, 255, 0.04);
      --fc-today-bg-color: rgba(200, 236, 90, 0.12);
      color: var(--texte);
    }
    :host ::ng-deep .fc-toolbar-title,
    :host ::ng-deep .fc-col-header-cell-cushion,
    :host ::ng-deep .fc-daygrid-day-number {
      color: var(--texte);
    }
  `,
})
export class GestionCalendrier {
  private readonly service = inject(GestionService);
  @ViewChild('calendrier', { static: true }) private readonly hote!: ElementRef<HTMLElement>;
  protected readonly abonnements = signal<Abonnement[]>([]);
  protected readonly tournees = signal<Tournee[]>([]);
  protected readonly livraisons = signal<Livraison[]>([]);
  protected readonly erreur = signal('');
  protected readonly message = signal('');
  protected tourneeId = '';
  protected abonnementId = '';
  protected datePdf = new Date().toISOString().slice(0, 10);
  protected readonly livraisonsJour = signal<Livraison[]>([]);
  private calendrier?: Calendar;

  constructor() {
    void this.charger();
  }

  private async charger(): Promise<void> {
    try {
      this.abonnements.set(await this.service.abonnements());
      this.tournees.set(await this.service.tournees());
      await this.rechargerLivraisons();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }

  protected async changerTournee(): Promise<void> {
    await this.rechargerLivraisons();
  }

  private async rechargerLivraisons(): Promise<void> {
    const livraisons = await this.service.livraisons(
      this.tourneeId ? { tourneeId: this.tourneeId } : {},
    );
    this.livraisons.set(livraisons);
    this.livraisonsJour.set(livraisons.filter((l) => l.date === this.datePdf));
    this.rendre();
  }

  private rendre(): void {
    this.calendrier?.destroy();
    this.calendrier = new Calendar(this.hote.nativeElement, {
      plugins: [dayGridPlugin, interactionPlugin],
      initialView: 'dayGridMonth',
      locale: frLocale,
      firstDay: 1,
      editable: true,
      height: 'auto',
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
        this.livraisonsJour.set(this.livraisons().filter((l) => l.date === this.datePdf));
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
