import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Bloc de chargement réutilisable (skeleton) affiché le temps qu'une donnée arrive.
 *
 * Le composant est purement décoratif : le conteneur qui l'affiche porte l'état
 * `aria-busy` et le texte de chargement accessible.
 */
@Component({
  selector: 'app-skeleton',
  template: `<span
    class="skeleton"
    [style.width]="largeur()"
    [style.height]="hauteur()"
    [style.border-radius]="rayon()"
    aria-hidden="true"
  ></span>`,
  styles: `
    :host {
      display: block;
    }
    .skeleton {
      display: block;
      max-width: 100%;
      background: linear-gradient(
        100deg,
        rgba(255, 255, 255, 0.06) 20%,
        rgba(255, 255, 255, 0.14) 40%,
        rgba(255, 255, 255, 0.06) 60%
      );
      background-size: 220% 100%;
      animation: skeleton-defilement 1.4s ease-in-out infinite;
    }
    @keyframes skeleton-defilement {
      from {
        background-position: 120% 0;
      }
      to {
        background-position: -120% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .skeleton {
        animation: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {
  /** Largeur CSS du bloc, par exemple « 60% » ou « 12rem ». */
  readonly largeur = input('100%');
  /** Hauteur CSS du bloc. */
  readonly hauteur = input('1rem');
  /** Rayon des angles. */
  readonly rayon = input('8px');
}

/**
 * Ligne de liste factice : reprend la structure d'une ligne de données le temps
 * que la liste arrive.
 */
@Component({
  selector: 'app-skeleton-ligne',
  imports: [Skeleton],
  template: `
    <li class="ligne" aria-hidden="true">
      <span class="ligne__texte">
        <app-skeleton [largeur]="largeurTitre()" hauteur="0.85rem" />
        <app-skeleton [largeur]="largeurDetail()" hauteur="0.7rem" />
      </span>
      @if (avecAction()) {
        <app-skeleton [largeur]="largeurAction()" hauteur="1.85rem" rayon="999px" />
      }
    </li>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonLigne {
  readonly largeurTitre = input('45%');
  readonly largeurDetail = input('35%');
  readonly largeurAction = input('5.5rem');
  readonly avecAction = input(true);
}
