import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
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
  return [...vue.querySelectorAll('.navbar__nav .navbar__lien > span')].map(
    (noeud) => noeud.textContent?.trim() ?? '',
  );
}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it("crée l'application", () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('affiche la navbar au visiteur', async () => {
    const vue = await afficher('visiteur');

    expect(vue.querySelector('.navbar__marque')?.textContent).toContain('Jardins de Cocagne');
    expect(vue.querySelector('.navbar__connexion')?.textContent).toContain('Se connecter');
  });

  it.each<Role>(['adherent', 'livreur', 'benevole', 'salarie', 'direction', 'reseau', 'partenaire'])(
    'affiche la même navbar et le compte au rôle %s',
    async (role) => {
      const vue = await afficher(role);

      expect(vue.querySelector('app-navbar .navbar')).not.toBeNull();
      expect(vue.querySelector('app-navbar app-garden-background')).not.toBeNull();
      expect(vue.querySelector('.navbar__marque')?.textContent).toContain('Jardins de Cocagne');
      expect(vue.querySelector('.navbar__compte-nom')?.textContent).toContain(
        TestBed.inject(SessionService).etiquette(),
      );
    },
  );

  it('affiche le titre de section du rôle', async () => {
    const titre = (vue: HTMLElement) => vue.querySelector('.navbar__section')?.textContent?.trim();

    expect(titre(await afficher('direction'))).toBe('Gestion');
  });

  it('affiche le compte de l’adhérente dans la navbar', async () => {
    const vue = await afficher('adherent');

    expect(vue.querySelector('.navbar__compte-nom')?.textContent).toContain('Claire');
  });

  it('marque la page courante dans la navbar', async () => {
    const vue = await afficher('visiteur', '/carte');
    const actif = vue.querySelector('.navbar__lien[aria-current="page"] > span');

    expect(actif?.textContent?.trim()).toBe('Points de dépôt');
  });

  it('ouvre le panneau de navigation mobile', async () => {
    TestBed.inject(SessionService).definirRole('visiteur');
    await TestBed.inject(Router).navigateByUrl('/a_propos');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const burger = fixture.nativeElement.querySelector('.navbar__bouton') as HTMLButtonElement;
    burger.click();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.navbar--ouvert')).not.toBeNull();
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

  it("suit l'entrée la plus précise, pas son parent", async () => {
    const vue = await afficher('direction', '/gestion/adherents');
    const actifs = [...vue.querySelectorAll('.navbar__lien[aria-current="page"] > span')];

    expect(actifs.map((noeud) => noeud.textContent?.trim())).toEqual(['Adhérents']);
  });
});

describe('À propos', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  it("affiche le jardin renvoyé par l'API", async () => {
    const harnais = await RouterTestingHarness.create();
    await harnais.navigateByUrl('/a_propos');

    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/jardins/thaon')
      .flush({
        donnees: {
          slug: 'thaon',
          nom: 'Jardin de Cocagne de Thaon-les-Vosges',
          ville: 'Thaon-les-Vosges',
          codePostal: '88150',
          position: null,
        },
      });
    harnais.detectChanges();

    expect(harnais.routeNativeElement?.textContent).toContain(
      'Jardin de Cocagne de Thaon-les-Vosges · Thaon-les-Vosges',
    );
  });

  it("prévient quand l'API ne répond pas", async () => {
    const harnais = await RouterTestingHarness.create();
    await harnais.navigateByUrl('/a_propos');

    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/jardins/thaon')
      .flush(null, { status: 503, statusText: 'Service Unavailable' });
    harnais.detectChanges();

    expect(harnais.routeNativeElement?.textContent).toContain('Le serveur ne répond pas');
  });
});

describe('roleGuard', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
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
