import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
import { SessionService, type Role, type Utilisateur } from './core/session';

function utilisateur(role: Exclude<Role, 'visiteur'>): Utilisateur {
  return {
    id: `id-${role}`,
    email: `${role}@thaon.test`,
    nom: 'Test',
    prenom: role === 'adherent' ? 'Claire' : role === 'direction' ? 'Marie' : 'Camille',
    role,
    roles: [role],
    jardin: { slug: 'thaon', nom: 'Jardin de Cocagne de Thaon-les-Vosges' },
  };
}

/** Ouvre une session sans passer par l'API. */
function ouvrir(role: Role): SessionService {
  const session = TestBed.inject(SessionService);
  session.ouvrir(role === 'visiteur' ? null : utilisateur(role));
  return session;
}

async function afficher(role: Role, url?: string): Promise<HTMLElement> {
  const session = ouvrir(role);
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

    expect(vue.querySelector('.topbar__marque')?.textContent).toContain('Jardins de Cocagne');
    expect(vue.querySelector('.topbar__compte-nom')?.textContent).toContain('Visiteur');
    expect(vue.textContent).not.toContain('Se connecter');
  });

  it.each<Role>([
    'adherent',
    'livreur',
    'benevole',
    'salarie',
    'direction',
    'reseau',
    'partenaire',
  ])('affiche la même navbar et le compte au rôle %s', async (role) => {
    const vue = await afficher(role);

    expect(vue.querySelector('app-navbar .navbar')).not.toBeNull();
    expect(vue.querySelector('app-garden-map')).not.toBeNull();
    expect(vue.querySelector('.topbar__marque')?.textContent).toContain('Jardins de Cocagne');
    expect(vue.querySelector('.topbar__compte-nom')?.textContent).toContain(
      TestBed.inject(SessionService).etiquette(),
    );
  });

  it('affiche le titre de section du rôle', async () => {
    const titre = (vue: HTMLElement) => vue.querySelector('.navbar__section')?.textContent?.trim();

    expect(titre(await afficher('direction'))).toBe('Gestion');
  });

  it('affiche le compte de l’adhérente dans la navbar', async () => {
    const vue = await afficher('adherent');

    expect(vue.querySelector('.topbar__compte-nom')?.textContent).toContain('Claire');
  });

  it('marque la page courante dans la navbar', async () => {
    const vue = await afficher('visiteur', '/carte');
    const actif = vue.querySelector('.navbar__lien[aria-current="page"] > span');

    expect(actif?.textContent?.trim()).toBe('Points de dépôt');
  });

  it('ouvre le panneau de navigation mobile', async () => {
    ouvrir('visiteur');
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

  it("montre à la direction les huit écrans de la maquette, dans l'ordre", async () => {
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
    ouvrir('visiteur');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/gestion/reglages');

    expect(TestBed.inject(Router).url).toBe('/a_propos');
  });

  it('laisse la direction ouvrir les réglages, avec le titre de la route', async () => {
    ouvrir('direction');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/gestion/reglages');
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/reglages')
      .flush({ donnees: { jardin: {}, saisons: [], fermetures: [], joursFeries: [] } });
    harnais.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/gestion/reglages');
    expect(harnais.routeNativeElement?.textContent).toContain('Réglages');
  });

  it('refuse les factures à un bénévole', async () => {
    ouvrir('benevole');
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/factures');

    expect(TestBed.inject(Router).url).toBe('/gestion');
  });
});

describe("Changement d'utilisateur", () => {
  const tour = () => new Promise((fin) => setTimeout(fin));
  const erreur = { status: 401, statusText: 'Unauthorized' };
  let session: SessionService;
  let http: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    session = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => sessionStorage.clear());

  function repondreDemo(role: Exclude<Role, 'visiteur'>): void {
    const requete = http.expectOne('/api/v1/auth/demo');
    expect(requete.request.body).toEqual({ role });
    requete.flush({ donnees: utilisateur(role) });
  }

  it("ouvre d'office la direction, sans écran de connexion", async () => {
    const chargement = session.charger();
    http.expectOne('/api/v1/auth/moi').flush({}, erreur);
    await tour();
    repondreDemo('direction');
    await chargement;

    expect(session.role()).toBe('direction');
    expect(session.apercu()).toBe(false);
  });

  it('reprend la session déjà ouverte', async () => {
    const chargement = session.charger();
    http.expectOne('/api/v1/auth/moi').flush({ donnees: utilisateur('livreur') });
    await chargement;

    http.expectNone('/api/v1/auth/demo');
    expect(session.role()).toBe('livreur');
  });

  it('reste visiteur après un rechargement si on l’a choisi', async () => {
    sessionStorage.setItem('cocagne-role', 'visiteur');
    const chargement = session.charger();
    http.expectOne('/api/v1/auth/deconnexion').flush(null);
    await chargement;

    expect(session.role()).toBe('visiteur');
  });

  it("change quand même d'utilisateur si l'API refuse ou ne répond pas", async () => {
    const changement = session.changer('salarie');
    http.expectOne('/api/v1/auth/demo').error(new ProgressEvent('error'));
    await changement;

    expect(session.role()).toBe('salarie');
    expect(session.apercu()).toBe(true);

    const retour = session.changer('visiteur');
    http.expectOne('/api/v1/auth/deconnexion').error(new ProgressEvent('error'));
    await retour;
    expect(session.role()).toBe('visiteur');
  });

  it('ferme la session précédente pour un rôle sans compte', async () => {
    session.ouvrir(utilisateur('direction'));
    const changement = session.changer('partenaire');
    http.expectOne('/api/v1/auth/deconnexion').flush(null);
    await changement;

    expect(session.role()).toBe('partenaire');
    expect(session.apercu()).toBe(true);
  });

  it("propose tous les utilisateurs dans le menu et ouvre l'accueil du rôle choisi", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('.topbar__compte')!
      .click();
    await fixture.whenStable();

    const choix = [...document.querySelectorAll<HTMLButtonElement>('.compte-role')];
    expect(choix.map((b) => b.querySelector('.mat-mdc-menu-item-text span')?.textContent)).toEqual([
      'Visiteur',
      'Adhérent',
      'Livreur',
      'Bénévole',
      'Salarié',
      'Direction',
      'Réseau Cocagne',
      'Partenaire',
    ]);

    choix[2]!.click();
    repondreDemo('livreur');
    await tour();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/tournee');
  });

  it("n'a plus de page de connexion", async () => {
    ouvrir('visiteur');
    const harnais = await RouterTestingHarness.create();
    await harnais.navigateByUrl('/connexion');

    expect(TestBed.inject(Router).url).toBe('/a_propos');
  });
});
