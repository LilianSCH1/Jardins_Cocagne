import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
import { indiceActif, lignesDe } from './core/navigation';
import { SessionService, type Role } from './core/session';
import { Placeholder } from './pages/placeholder';

async function afficher(role: Role, url?: string): Promise<HTMLElement> {
  const session = TestBed.inject(SessionService);
  session.definirRole(role);
  await TestBed.inject(Router).navigateByUrl(url ?? session.accueil());
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function libelles(vue: HTMLElement): string[] {
  const front = [...vue.querySelectorAll('.front-menu__nav .front-menu__lien > span')];
  if (front.length > 0) {
    return front.map((noeud) => noeud.textContent?.trim() ?? '');
  }
  return [...vue.querySelectorAll('.rail__menu .rail__item span')].map(
    (noeud) => noeud.textContent?.trim() ?? '',
  );
}

function liens(vue: HTMLElement): HTMLElement[] {
  return [...vue.querySelectorAll<HTMLElement>('.rail__menu .rail__item .rail__lien')];
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withComponentInputBinding())],
    }).compileComponents();
  });

  it("crée l'application", () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('affiche la navbar front office au visiteur', async () => {
    const vue = await afficher('visiteur');

    expect(vue.querySelector('app-front-navbar')).not.toBeNull();
    expect(vue.querySelector('app-sidebar')).toBeNull();
    expect(vue.querySelector('.front-menu__marque')?.textContent).toContain('Jardins de Cocagne');
    expect(vue.querySelector('.front-menu__connexion')?.textContent).toContain('Se connecter');
  });

  it('garde le rail pour les écrans de gestion', async () => {
    const vue = await afficher('direction');

    expect(vue.querySelector('app-sidebar')).not.toBeNull();
    expect(vue.querySelector('app-front-navbar')).toBeNull();
  });

  it('affiche le compte de l’adhérente dans la navbar', async () => {
    const vue = await afficher('adherent');

    expect(vue.querySelector('.front-menu__compte-nom')?.textContent).toContain('Claire');
  });

  it('marque la page courante dans la navbar front office', async () => {
    const vue = await afficher('visiteur', '/carte');
    const actif = vue.querySelector('.front-menu__lien[aria-current="page"] > span');

    expect(actif?.textContent?.trim()).toBe('Points de dépôt');
  });

  it('ouvre le panneau de navigation mobile', async () => {
    TestBed.inject(SessionService).definirRole('visiteur');
    await TestBed.inject(Router).navigateByUrl('/a_propos');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const burger = fixture.nativeElement.querySelector('.front-menu__bouton') as HTMLButtonElement;
    burger.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.front-menu--ouvert')).not.toBeNull();
    expect(burger.getAttribute('aria-expanded')).toBe('true');
  });

  it('montre au visiteur la découverte, sans écran de gestion', async () => {
    expect(libelles(await afficher('visiteur'))).toEqual([
      'À propos',
      'Points de dépôt',
      'Abonnements',
      'Devenir adhérent',
    ]);
  });

  it("montre à l'adhérent ses écrans, sans écran de gestion", async () => {
    expect(libelles(await afficher('adherent'))).toEqual([
      'Mon espace',
      'Mon panier',
      'Mes livraisons',
      'Mes factures',
    ]);
  });

  it('montre à la direction les huit écrans de la maquette, dans l\'ordre', async () => {
    expect(libelles(await afficher('direction'))).toEqual([
      'Accueil',
      'Adhérents',
      'Abonnements',
      'Dépôts',
      'Tournées',
      'Calendrier',
      'Règlements',
      'Réglages',
    ]);
  });

  it('cache Règlements et Réglages à un bénévole', async () => {
    const menu = libelles(await afficher('benevole'));

    expect(menu).toEqual(['Accueil', 'Tournées', 'Calendrier']);
  });

  it('réserve la tournée au livreur et la documentation au partenaire', async () => {
    expect(libelles(await afficher('livreur'))).toEqual(['Ma tournée']);
    expect(libelles(await afficher('partenaire'))).toEqual(['Documentation API']);
  });

  it('affiche la marque et le compte, en haut et en bas du rail', async () => {
    const vue = await afficher('direction');

    expect(vue.querySelector('.rail__marque span')?.textContent).toContain('Jardins de Cocagne');
    expect(vue.querySelector('.rail__marque span')?.textContent).toContain('Thaon');
    expect(vue.querySelector('.rail__pied span')?.textContent).toContain('Marie (direction)');
  });

  it('marque la page courante et pose la pastille dessus', async () => {
    const vue = await afficher('direction', '/gestion/tournees');
    const actif = liens(vue).findIndex((lien) => lien.getAttribute('aria-current') === 'page');

    expect(actif).toBe(4);
    expect((vue.querySelector('.rail') as HTMLElement).style.getPropertyValue('--case')).toBe('4');
  });

  it("suit l'entrée la plus précise, pas son parent", async () => {
    const vue = await afficher('direction', '/gestion/adherents');

    expect(liens(vue).findIndex((lien) => lien.getAttribute('aria-current') === 'page')).toBe(1);
  });
});

describe('indiceActif', () => {
  const entrees = lignesDe('direction').map((ligne) => ligne.entree);

  it('choisit la correspondance la plus précise', () => {
    expect(indiceActif('/gestion/adherents', entrees)).toBe(1);
    expect(indiceActif('/gestion', entrees)).toBe(0);
  });

  it("retombe sur la première entrée quand rien ne correspond", () => {
    expect(indiceActif('/inconnu', entrees)).toBe(0);
    expect(indiceActif('/', entrees)).toBe(0);
  });

  it('ne marque aucun groupe quand le rôle n\'en voit qu\'un', () => {
    expect(lignesDe('direction').some((ligne) => ligne.debut)).toBe(false);
  });
});

describe('roleGuard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding())],
    }).compileComponents();
  });

  it("renvoie un visiteur vers son écran d'accueil", async () => {
    TestBed.inject(SessionService).definirRole('visiteur');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/gestion/reglages');

    expect(TestBed.inject(Router).url).toBe('/a_propos');
  });

  it('laisse la direction ouvrir les réglages, avec le titre de la route', async () => {
    TestBed.inject(SessionService).definirRole('direction');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/gestion/reglages', Placeholder);

    expect(TestBed.inject(Router).url).toBe('/gestion/reglages');
    expect(harnais.routeNativeElement?.textContent).toContain('Réglages');
  });

  it('refuse les factures à un bénévole', async () => {
    TestBed.inject(SessionService).definirRole('benevole');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/factures');

    expect(TestBed.inject(Router).url).toBe('/gestion');
  });
});
