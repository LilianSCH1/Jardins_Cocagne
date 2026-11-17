# <img src="docs/assets/icons/sun.svg" width="30" height="30" alt="" /> Jardins de Cocagne

Application web Angular de découverte et de gestion du réseau. Projet SAE.

Angular 21 · Node.js 24 · TypeScript 5.9 · Angular Material · Vitest · Docker

## <img src="docs/assets/icons/information-circle.svg" width="22" height="22" alt="" /> Aperçu

Front fonctionnel avec session simulée. Authentification et backend pas encore branchés.
Certains écrans de gestion, livraison et API restent des placeholders.

Menu et gardes de route partagent la même source de droits : `src/app/core/navigation.ts`.

## <img src="docs/assets/icons/sparkles.svg" width="22" height="22" alt="" /> Fonctionnalités

- Découverte : à propos, points de dépôt, abonnements, inscription adhérent.
- Espaces par rôle : visiteur, adhérent, livreur, bénévole, salarié, direction, réseau et partenaire.
- Navigation responsive, menu vertical fixe et accès filtré par rôle.
- Gestion : adhérents, abonnements, dépôts, tournées, calendrier, règlements et réglages.
- Qualité : Vitest, CI/CD, image Docker Nginx non privilégiée et publication GHCR.

## <img src="docs/assets/icons/rocket-launch.svg" width="22" height="22" alt="" /> Démarrage

Node.js 24.13.1 requis, version fixée dans `.nvmrc`.

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
npm start
```

Application sur `http://localhost:4200`. Aucun secret ni variable d'environnement requis.

## <img src="docs/assets/icons/user-group.svg" width="22" height="22" alt="" /> Rôles

`visiteur` → `/a_propos` · `adhérent` → `/adherent` · `livreur` → `/tournee`

`bénévole`, `salarié`, `direction`, `réseau` → `/gestion` · `partenaire` → `/api`

Le menu de compte permet de changer de rôle pour tester chaque parcours.

## <img src="docs/assets/icons/command-line.svg" width="22" height="22" alt="" /> Scripts

- `npm start` : serveur de développement sur le port 4200.
- `npm run build` : build de production dans `dist/jardins-cocagne/browser`.
- `npm run test:ci` : tests Vitest sans surveillance.
- `npm run format:check` : vérifie le formatage de l'infrastructure.

## <img src="docs/assets/icons/cube.svg" width="22" height="22" alt="" /> Docker

```bash
docker compose up --build
```

Application sur `http://localhost:8080`. Healthcheck : `/healthz`.

```bash
docker pull ghcr.io/liliansch1/jardins_cocagne:latest
docker run --rm -p 8080:8080 ghcr.io/liliansch1/jardins_cocagne:latest
```

## <img src="docs/assets/icons/shield-check.svg" width="22" height="22" alt="" /> CI/CD

GitHub Actions vérifie l'audit de production, le formatage, les tests et le build.
La CD publie l'image sur GHCR depuis `main` et les tags `vX.Y.Z`, avec provenance et SBOM.
Dependabot et une maintenance hebdomadaire suivent les dépendances.

## <img src="docs/assets/icons/book-open.svg" width="22" height="22" alt="" /> Documentation

- [Guide de développement](docs/DEVELOPMENT.md) : installation, scripts, devcontainer, conventions.
- [CI/CD et sécurité](docs/CI-CD.md) : workflows, GHCR, Dependabot, limites GitHub.
- [SETUP.md](SETUP.md) : historique de création du projet.

## <img src="docs/assets/icons/users.svg" width="22" height="22" alt="" /> Contribution

Branches : `main`, `dev`, `feature/*`, `fix/*`, `hotfix/*`, `chore/*`.
Commits : `feat:`, `fix:`, `core:`, `docs:`, `test:`, `ci:`, `build:`, `chore:`.
Pull request : CI obligatoire. Documentation JSDoc/TSDoc (`@author`, `@param`, `@returns`),
sans commentaire d'implémentation.

## Licence

Projet pédagogique SAE. Aucune licence open source déclarée.

Icônes [Heroicons](https://heroicons.com) (MIT).
