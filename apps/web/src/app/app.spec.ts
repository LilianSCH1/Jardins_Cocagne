import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
import { SessionService, type Role, type Utilisateur } from './core/session';
import { Placeholder } from './pages/placeholder';

function utilisateur(role: Exclude<Role, 'visiteur'>): Utilisateur {
  return {
    id: `id-${role}`,
    email: `${role}@thaon.test`,
    nom: 'Test',
    prenom: role === 'adherent' ? 'Claire' : role === 'direction' ? 'Marie' : 'Camille',
    role,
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
    const connexion = vue.querySelector<HTMLAnchorElement>('a.topbar__connexion');
    expect(connexion?.textContent).toContain('Se connecter');
    expect(connexion?.getAttribute('href')).toBe('/connexion');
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

    await harnais.navigateByUrl('/gestion/reglages', Placeholder);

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

describe('Connexion', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  async function remplir(email: string, motDePasse: string) {
    const harnais = await RouterTestingHarness.create();
    await harnais.navigateByUrl('/connexion');
    const vue = harnais.routeNativeElement!;
    const champ = (selecteur: string) => vue.querySelector<HTMLInputElement>(selecteur)!;
    champ('input[type="email"]').value = email;
    champ('input[type="email"]').dispatchEvent(new Event('input'));
    champ('input[autocomplete="current-password"]').value = motDePasse;
    champ('input[autocomplete="current-password"]').dispatchEvent(new Event('input'));
    vue.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    return harnais;
  }

  it("ouvre la session renvoyée par l'API et mène à l'accueil du rôle", async () => {
    const harnais = await remplir('direction@thaon.test', 'secret');

    const requete = TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/connexion');
    expect(requete.request.body).toEqual({ email: 'direction@thaon.test', motDePasse: 'secret' });
    requete.flush({ donnees: utilisateur('direction') });
    await harnais.fixture.whenStable();

    expect(TestBed.inject(SessionService).role()).toBe('direction');
    expect(TestBed.inject(Router).url).toBe('/gestion');
  });

  it("affiche le message d'erreur de l'API", async () => {
    const harnais = await remplir('direction@thaon.test', 'faux');

    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/auth/connexion')
      .flush(
        {
          erreur: {
            code: 'identifiants_invalides',
            message: 'Adresse e-mail ou mot de passe incorrect.',
          },
        },
        { status: 401, statusText: 'Unauthorized' },
      );
    await harnais.fixture.whenStable();
    harnais.detectChanges();

    expect(harnais.routeNativeElement?.querySelector('[role="alert"]')?.textContent).toContain(
      'Adresse e-mail ou mot de passe incorrect.',
    );
    expect(TestBed.inject(SessionService).estConnecte()).toBe(false);
  });

  it("n'appelle pas l'API si le formulaire est incomplet", async () => {
    await remplir('', '');

    TestBed.inject(HttpTestingController).expectNone('/api/v1/auth/connexion');
  });
});

describe('Accès de démonstration', () => {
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
  });

  const tousLesRoles = ['direction', 'salarie', 'benevole', 'livreur', 'adherent'];

  /** Démarre la session comme au lancement, l'API répondant `demo` sur /auth/demo. */
  async function demarrer(demo: boolean): Promise<SessionService> {
    const session = TestBed.inject(SessionService);
    const http = TestBed.inject(HttpTestingController);
    const chargement = session.charger();
    http
      .expectOne('/api/v1/auth/moi')
      .flush({ erreur: { code: 'non_connecte', message: '' } }, { status: 401, statusText: '' });
    const roles = http.expectOne('/api/v1/auth/demo');
    if (demo) roles.flush({ donnees: { roles: tousLesRoles } });
    else roles.flush({}, { status: 404, statusText: 'Not Found' });
    await Promise.resolve();
    await new Promise((fin) => setTimeout(fin));
    if (demo) {
      const ouverture = http.expectOne('/api/v1/auth/demo');
      expect(ouverture.request.method).toBe('POST');
      expect(ouverture.request.body).toEqual({ role: 'direction' });
      ouverture.flush({ donnees: utilisateur('direction') });
    }
    await chargement;
    return session;
  }

  it("ouvre d'office la session de la direction, sans écran de connexion", async () => {
    const session = await demarrer(true);

    expect(session.role()).toBe('direction');
    expect(session.rolesDemo()).toEqual(['visiteur', ...tousLesRoles]);
  });

  it("reste un visiteur ordinaire quand l'API n'a pas la démonstration", async () => {
    const session = await demarrer(false);

    expect(session.role()).toBe('visiteur');
    expect(session.estDemo()).toBe(false);
    TestBed.inject(HttpTestingController).expectNone('/api/v1/auth/demo');
  });

  it('remplace « Se connecter » par le choix du rôle', async () => {
    const session = await demarrer(true);
    session.ouvrir(null);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const vue = fixture.nativeElement as HTMLElement;

    expect(vue.querySelector('a.topbar__connexion')).toBeNull();
    expect(vue.querySelector('button.topbar__connexion')?.textContent).toContain(
      'Voir en tant que',
    );
  });

  it('passe au livreur sans mot de passe', async () => {
    const session = await demarrer(true);

    const passage = session.essayer('livreur');
    const requete = TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/demo');
    expect(requete.request.body).toEqual({ role: 'livreur' });
    requete.flush({ donnees: utilisateur('livreur') });

    expect(await passage).toBe(true);
    expect(session.role()).toBe('livreur');
  });

  it('ouvre directement un écran réservé, en passant au rôle autorisé', async () => {
    const session = await demarrer(true);
    session.ouvrir(utilisateur('adherent'));
    const harnais = await RouterTestingHarness.create();

    const navigation = harnais.navigateByUrl('/gestion/reglages');
    await new Promise((fin) => setTimeout(fin));
    const requete = TestBed.inject(HttpTestingController).expectOne('/api/v1/auth/demo');
    expect(requete.request.body).toEqual({ role: 'direction' });
    requete.flush({ donnees: utilisateur('direction') });
    await navigation;

    expect(TestBed.inject(Router).url).toBe('/gestion/reglages');
  });

  it("garde le choix du rôle quand l'API ne répond pas, sans « Se connecter »", async () => {
    const session = TestBed.inject(SessionService);
    const http = TestBed.inject(HttpTestingController);
    const chargement = session.charger();
    http.expectOne('/api/v1/auth/moi').error(new ProgressEvent('error'));
    http.expectOne('/api/v1/auth/demo').error(new ProgressEvent('error'));
    await chargement;

    expect(session.serveurInjoignable()).toBe(true);
    expect(session.estDemo()).toBe(true);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('a.topbar__connexion')).toBeNull();
  });

  it("n'affiche pas l'écran de connexion", async () => {
    await demarrer(true);
    const harnais = await RouterTestingHarness.create();

    await harnais.navigateByUrl('/connexion');

    expect(TestBed.inject(Router).url).toBe('/gestion');
  });
});
