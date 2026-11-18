import { Component, input } from '@angular/core';

/**
 * Page d'attente d'un écran pas encore construit.
 *
 * Le titre vient des données de route, donc du libellé de l'entrée de menu : chaque
 * écran à venir se déclare en une ligne dans `app.routes.ts` et sera remplacé par son
 * vrai composant le moment venu.
 */
@Component({
  selector: 'app-page-attente',
  template: `<section class="page"><h1>{{ titre() }}</h1></section>`,
})
export class Placeholder {
  /** Titre affiché, fourni par les données de route. */
  readonly titre = input<string>();
}
