import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  NgZone,
  type OnDestroy,
  inject,
  viewChild,
} from '@angular/core';

interface Feuille {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  rotation: number;
  taille: number;
  alpha: number;
  couleur: string;
}

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rayon: number;
  alpha: number;
  phase: number;
}

/**
 * Fond végétal animé de la navbar.
 *
 * Le canvas dessine quelques feuilles et grains de pollen. L'animation tourne hors
 * d'Angular, s'arrête quand l'onglet est caché et reste fixe si l'utilisateur a
 * demandé moins de mouvement.
 */
@Component({
  selector: 'app-garden-background',
  template: '<canvas #canvas aria-hidden="true"></canvas>',
  styleUrl: './garden-background.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GardenBackground implements AfterViewInit, OnDestroy {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly zone = inject(NgZone);
  private readonly reduction =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly canvasDisponible =
    typeof navigator === 'undefined' || !navigator.userAgent.includes('jsdom');

  private contexte: CanvasRenderingContext2D | null = null;
  private observation: ResizeObserver | null = null;
  private frame = 0;
  private dernier = 0;
  private largeur = 0;
  private hauteur = 0;
  private dpr = 1;
  private visible = true;
  private feuilles: Feuille[] = [];
  private grains: Grain[] = [];

  ngAfterViewInit(): void {
    if (!this.canvasDisponible) {
      return;
    }

    const canvas = this.canvas().nativeElement;
    this.contexte = canvas.getContext('2d');
    if (!this.contexte) {
      return;
    }

    this.zone.runOutsideAngular(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.observation = new ResizeObserver(() => this.redimensionner());
        this.observation.observe(canvas);
      }
      document.addEventListener('visibilitychange', this.surVisibilite);
      this.redimensionner();
      if (this.reduction) {
        this.dessiner(0);
      } else {
        this.demarrer();
      }
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.observation?.disconnect();
    document.removeEventListener('visibilitychange', this.surVisibilite);
  }

  private surVisibilite = (): void => {
    this.visible = !document.hidden;
    if (!this.visible) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      return;
    }
    this.dernier = 0;
    if (this.reduction) {
      this.dessiner(0);
    } else {
      this.demarrer();
    }
  };

  private demarrer(): void {
    if (this.frame) {
      return;
    }
    this.frame = requestAnimationFrame(this.animer);
  }

  private animer = (temps: number): void => {
    this.frame = 0;
    if (!this.visible) {
      return;
    }
    const delta = this.dernier ? Math.min((temps - this.dernier) / 1000, 0.05) : 0;
    this.dernier = temps;
    this.mettreAJour(delta);
    this.dessiner(temps / 1000);
    this.frame = requestAnimationFrame(this.animer);
  };

  private redimensionner(): void {
    const canvas = this.canvas().nativeElement;
    const rect = canvas.getBoundingClientRect();
    const largeur = Math.max(1, Math.round(rect.width));
    const hauteur = Math.max(1, Math.round(rect.height));
    if (largeur === this.largeur && hauteur === this.hauteur) {
      return;
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.largeur = largeur;
    this.hauteur = hauteur;
    canvas.width = Math.round(largeur * this.dpr);
    canvas.height = Math.round(hauteur * this.dpr);
    this.contexte?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.creer();
    this.dessiner(0);
  }

  private creer(): void {
    const surface = this.largeur * this.hauteur;
    const densite = Math.round(surface / 18000);
    const nbFeuilles = Math.min(18, Math.max(8, densite));
    const nbGrains = Math.min(34, Math.max(12, Math.round(densite * 1.4)));
    const couleurs = [
      'rgba(47, 107, 79, 0.20)',
      'rgba(93, 138, 92, 0.18)',
      'rgba(151, 177, 116, 0.20)',
      'rgba(188, 166, 96, 0.15)',
    ];

    this.feuilles = Array.from({ length: nbFeuilles }, () => ({
      x: Math.random() * this.largeur,
      y: Math.random() * this.hauteur,
      vx: (Math.random() - 0.5) * 3,
      vy: 3 + Math.random() * 7,
      angle: Math.random() * Math.PI * 2,
      rotation: (Math.random() - 0.5) * 0.35,
      taille: 7 + Math.random() * 10,
      alpha: 0.45 + Math.random() * 0.5,
      couleur: couleurs[Math.floor(Math.random() * couleurs.length)],
    }));

    this.grains = Array.from({ length: nbGrains }, () => ({
      x: Math.random() * this.largeur,
      y: Math.random() * this.hauteur,
      vx: (Math.random() - 0.5) * 2,
      vy: -(1 + Math.random() * 3),
      rayon: 0.8 + Math.random() * 1.4,
      alpha: 0.12 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  private mettreAJour(delta: number): void {
    const marge = 28;
    for (const feuille of this.feuilles) {
      feuille.x += feuille.vx * delta;
      feuille.y += feuille.vy * delta;
      feuille.angle += feuille.rotation * delta;
      if (feuille.y > this.hauteur + marge) {
        feuille.y = -marge;
        feuille.x = Math.random() * this.largeur;
      }
      if (feuille.x > this.largeur + marge) {
        feuille.x = -marge;
      } else if (feuille.x < -marge) {
        feuille.x = this.largeur + marge;
      }
    }

    for (const grain of this.grains) {
      grain.x += grain.vx * delta;
      grain.y += grain.vy * delta;
      if (grain.y < -marge) {
        grain.y = this.hauteur + marge;
        grain.x = Math.random() * this.largeur;
      }
      if (grain.x > this.largeur + marge) {
        grain.x = -marge;
      } else if (grain.x < -marge) {
        grain.x = this.largeur + marge;
      }
    }
  }

  private dessiner(temps: number): void {
    const contexte = this.contexte;
    if (!contexte) {
      return;
    }

    contexte.clearRect(0, 0, this.largeur, this.hauteur);

    for (const grain of this.grains) {
      const lueur = 0.55 + 0.45 * Math.sin(temps * 1.4 + grain.phase);
      contexte.beginPath();
      contexte.arc(grain.x, grain.y, grain.rayon, 0, Math.PI * 2);
      contexte.fillStyle = `rgba(184, 161, 90, ${grain.alpha * lueur})`;
      contexte.fill();
    }

    for (const feuille of this.feuilles) {
      contexte.save();
      contexte.translate(feuille.x, feuille.y);
      contexte.rotate(feuille.angle);
      contexte.scale(feuille.taille / 18, feuille.taille / 18);
      contexte.globalAlpha = feuille.alpha;
      contexte.fillStyle = feuille.couleur;
      contexte.beginPath();
      contexte.moveTo(0, 0);
      contexte.bezierCurveTo(7, -9, 17, -3, 19, 8);
      contexte.bezierCurveTo(10, 13, 2, 8, 0, 0);
      contexte.fill();
      contexte.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      contexte.lineWidth = 1;
      contexte.beginPath();
      contexte.moveTo(1, 1);
      contexte.quadraticCurveTo(8, 2, 18, 8);
      contexte.stroke();
      contexte.restore();
    }
  }
}
