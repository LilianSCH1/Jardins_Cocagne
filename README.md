# Jardins de Cocagne

Application web Angular pour le réseau des Jardins de Cocagne. Le front couvre la
découverte publique, l'espace adhérent, la gestion quotidienne, l'application livreur et
l'accès API. Projet SAE réalisé en groupe.

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest-6E9F18?logo=vitest&logoColor=white)

## État actuel

Le projet est un front fonctionnel avec une session simulée. L'authentification et le
backend ne sont pas encore branchés. Plusieurs écrans de gestion, de livraison et d'API
sont des placeholders prêts à recevoir leurs composants définitifs.

La navigation est déjà structurée par rôle. Le menu vertical, fixe et sur toute la
hauteur de l'écran change ses liens et son pied de page selon le rôle actif. Le menu et
les gardes de route lisent la même source de droits dans `src/app/core/navigation.ts`.

## Fonctionnalités

- Découverte publique : à propos, points de dépôt, abonnements, inscription adhérent.
- Espaces par rôle : visiteur, adhérent, livreur, bénévole, salarié, direction, réseau et partenaire.
- Navigation adaptative avec garde de routes et redirection vers l'accueil du rôle.
- Bascule de rôle via le menu de compte pour tester tous les parcours.
- Interface responsive en Angular Material et SCSS, avec navbar verticale et fond végétal animé.
- Écrans de gestion : adhérents, abonnements, dépôts, tournées, calendrier, règlements et réglages.
- Tests unitaires Vitest avec jsdom.
- CI/CD GitHub Actions, image Docker Nginx non privilégiée et publication GHCR.

## Stack technique

| Outil                   | Version | Usage                                |
| ----------------------- | ------- | ------------------------------------ |
| Node.js                 | 24.13.1 | Exécution locale, CI et build Docker |
| Angular                 | 21      | Framework applicatif                 |
| TypeScript              | 5.9     | Langage                              |
| Angular Material et CDK | 21      | Composants et icônes                 |
| SCSS                    | —       | Styles                               |
| Vitest et jsdom         | 4 et 27 | Tests unitaires                      |
| Docker et Nginx         | —       | Image de production                  |
| GitHub Actions          | —       | CI/CD, audits et publication         |

## Prérequis

- Node.js 24.13.1, version fixée dans `.nvmrc`
- npm 11 ou supérieur
- Git
- Docker, uniquement pour construire ou lancer l'image

## Installation

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
npm start
```

L'application est disponible sur `http://localhost:4200`. Aucune variable d'environnement
n'est nécessaire pour le front actuel.

Vérifier l'installation :

```bash
npm run test:ci
npm run build
```

## Utilisation

Le menu de compte permet de changer de rôle et d'ouvrir l'accueil correspondant.

| Rôle       | Accueil     | Parcours principal                                    |
| ---------- | ----------- | ----------------------------------------------------- |
| Visiteur   | `/a_propos` | Découverte, points de dépôt, abonnements, inscription |
| Adhérent   | `/adherent` | Espace personnel, panier, livraisons, factures        |
| Livreur    | `/tournee`  | Tournée de livraison                                  |
| Bénévole   | `/gestion`  | Accueil, tournées, calendrier                         |
| Salarié    | `/gestion`  | Gestion quotidienne                                   |
| Direction  | `/gestion`  | Gestion complète, règlements et réglages              |
| Réseau     | `/gestion`  | Accueil réseau                                        |
| Partenaire | `/api`      | Documentation API                                     |

Les écrans sans implémentation dédiée affichent un placeholder avec le titre de la route.

## Scripts

| Commande                   | Effet                                                   |
| -------------------------- | ------------------------------------------------------- |
| `npm start`                | Serveur de développement Angular sur le port 4200       |
| `npm run build`            | Build de production dans `dist/jardins-cocagne/browser` |
| `npm run watch`            | Build de développement en continu                       |
| `npm test`                 | Tests Vitest en mode interactif                         |
| `npm run test:ci`          | Tests Vitest sans surveillance                          |
| `npm run format`           | Formatage Prettier                                      |
| `npm run format:check`     | Vérification Prettier de l'infrastructure               |
| `npm run ng -- <commande>` | Accès direct à Angular CLI                              |

## Structure du projet

```text
.
├── .devcontainer/          Environnement VS Code reproductible
├── .github/                Workflows GitHub Actions et Dependabot
├── docker/                 Configuration Nginx
├── docs/                   Documentation de développement et CI/CD
├── public/                 Fichiers statiques
├── src/
│   ├── app/
│   │   ├── core/           Session, navigation et garde de routes
│   │   ├── layout/         Navbar et fond animé
│   │   └── pages/          Écrans publics, adhérent et gestion
│   ├── index.html
│   ├── main.ts
│   └── styles.scss
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Qualité et automatisation

La CI s'exécute sur Node.js 24 avec un cache npm et annule les exécutions obsolètes sur les
pull requests. Elle vérifie l'audit des dépendances de production, le formatage de
l'infrastructure, les tests et le build.

| Workflow      | Rôle                                                                    |
| ------------- | ----------------------------------------------------------------------- |
| `CI`          | Commits, branches, pull requests, merge group, cron et lancement manuel |
| `CD`          | Publication de l'image sur GHCR depuis `main` et les tags `vX.Y.Z`      |
| `Container`   | Build et test de santé de l'image quand Docker change                   |
| `Maintenance` | Audit complet et dépendances obsolètes chaque lundi                     |
| Dependabot    | PR npm, GitHub Actions, Docker et devcontainer chaque lundi             |

L'image est publiée sur `ghcr.io/liliansch1/jardins_cocagne` avec provenance et SBOM. Les
workflows utilisent des permissions minimales, des actions épinglées par SHA et aucun
secret applicatif.

## Docker

Construire et lancer l'application :

```bash
docker compose up --build
```

L'application est disponible sur `http://localhost:8080`. Le healthcheck interroge
`/healthz`.

Récupérer l'image publiée :

```bash
docker login ghcr.io
docker pull ghcr.io/liliansch1/jardins_cocagne:latest
docker run --rm -p 8080:8080 ghcr.io/liliansch1/jardins_cocagne:latest
```

Le conteneur final utilise Nginx non privilégié, écoute sur le port 8080, s'exécute en
lecture seule, supprime toutes les capacités Linux et applique une politique CSP et des
en-têtes de sécurité.

## Devcontainer

Ouvrir le dépôt dans VS Code, puis choisir `Dev Containers: Reopen in Container`. Le
conteneur fournit Node.js 24, Docker-in-Docker, Angular, Prettier et les extensions
GitHub Actions. Les dépendances sont installées avec `npm ci` et les ports 4200 et 8080
sont exposés.

## Contribution

| Branche     | Usage                                   |
| ----------- | --------------------------------------- |
| `main`      | Version stable et livrable              |
| `dev`       | Intégration des fonctionnalités         |
| `feature/*` | Nouvelle fonctionnalité                 |
| `fix/*`     | Correction non urgente                  |
| `hotfix/*`  | Correction urgente depuis `main`        |
| `chore/*`   | Outillage, configuration et dépendances |

Préfixes de commit : `feat:`, `fix:`, `core:`, `docs:`, `test:`, `ci:`, `build:`, `chore:`,
`security:` et `perf:`.

Une pull request doit passer la CI avant fusion. Le code utilise la documentation
JSDoc/TSDoc (`@author`, `@param`, `@returns`) et évite les commentaires d'implémentation.
La documentation d'infrastructure reste dans `docs/`.

## Documentation

| Document                                      | Contenu                                                              |
| --------------------------------------------- | -------------------------------------------------------------------- |
| [Guide de développement](docs/DEVELOPMENT.md) | Installation, scripts, devcontainer, Docker, branches et conventions |
| [CI/CD et sécurité](docs/CI-CD.md)            | Workflows, livraison GHCR, Dependabot, sécurité et limites GitHub    |
| [SETUP.md](SETUP.md)                          | Historique de création et de configuration du projet                 |

## Licence

Projet pédagogique réalisé dans le cadre d'une SAE. Aucune licence open source n'est
déclarée dans ce dépôt.
