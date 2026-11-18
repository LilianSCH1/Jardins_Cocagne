import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  afterNextRender,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';

import { JardinService } from '../../core/jardin.service';

/** Imagerie satellite Esri World Imagery, sans clé ; l'attribution est affichée dans le menu. */
const TUILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

/** Prairie Claudel, Thaon-les-Vosges : utilisé tant que l'API n'a pas répondu. */
const POSITION_PAR_DEFAUT: [number, number] = [48.2534, 6.4256];
const ZOOM = 17.5;

/** Place occupée par la barre du haut, le menu et le panneau de page, en pixels. */
const MARGES = { haut: 90, droite: 470, bas: 40, gauche: 260 };

/**
 * Le jardin réel, vu du ciel, en fond de toute l'application.
 *
 * La carte se centre sur la position du jardin lue dans l'API, dans l'espace laissé
 * libre par les panneaux. Leaflet est chargé à la demande, après le premier rendu,
 * pour ne pas alourdir le démarrage.
 */
@Component({
  selector: 'app-garden-map',
  template: `<div #hote class="carte" role="img" [attr.aria-label]="libelle()"></div>`,
  styleUrl: './garden-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GardenMap {
  private readonly fiche = inject(JardinService).fiche;
  private readonly hote = viewChild.required<ElementRef<HTMLElement>>('hote');

  private L?: typeof Leaflet;
  private map?: Leaflet.Map;

  protected libelle(): string {
    const fiche = this.fiche();
    return fiche.etat === 'pret'
      ? `Vue satellite du ${fiche.jardin.nom}`
      : 'Vue satellite du jardin';
  }

  constructor() {
    afterNextRender(() => {
      // Les tests tournent dans jsdom, sans mise en page : la carte n'y a pas de sens.
      if (navigator.userAgent.includes('jsdom')) return;
      void import('leaflet').then((module) => {
        this.L = (module as unknown as { default?: typeof Leaflet }).default ?? module;
        this.initialiser();
      });
    });

    inject(DestroyRef).onDestroy(() => this.map?.remove());

    // Recentre la carte quand la fiche du jardin arrive.
    effect(() => {
      this.fiche();
      untracked(() => this.centrer(true));
    });
  }

  private position(): [number, number] {
    const fiche = this.fiche();
    const position = fiche.etat === 'pret' ? fiche.jardin.position : null;
    return position ? [position.latitude, position.longitude] : POSITION_PAR_DEFAUT;
  }

  private initialiser(): void {
    const L = this.L!;
    this.map = L.map(this.hote().nativeElement, {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.25,
      minZoom: 11,
      maxZoom: 20,
    });
    L.tileLayer(TUILES, { maxNativeZoom: 18, maxZoom: 20 }).addTo(this.map);
    this.centrer(false);

    new ResizeObserver(() => {
      this.map?.invalidateSize();
      this.centrer(false);
    }).observe(this.hote().nativeElement);
  }

  /** Place le jardin au milieu de l'espace que les panneaux laissent visible. */
  private centrer(anime: boolean): void {
    if (!this.map) return;
    const mobile = window.innerWidth <= 900;
    const decalage: [number, number] = mobile
      ? [0, window.innerHeight * 0.2]
      : [(MARGES.droite - MARGES.gauche) / 2, (MARGES.bas - MARGES.haut) / 2];
    const point = this.map.project(this.position(), ZOOM).add(decalage);
    const centre = this.map.unproject(point, ZOOM);
    if (anime) this.map.flyTo(centre, ZOOM, { duration: 1.1 });
    else this.map.setView(centre, ZOOM, { animate: false });
  }
}
