# <img src="docs/assets/icons/sun.svg" width="30" height="30" alt="" /> Jardins de Cocagne

Plateforme de gestion des Jardins de Cocagne : une interface Angular, une API Express et
une base PostgreSQL partagée par tous les jardins du réseau.

## Structure du dépôt

| Dossier           | Contenu                                                            |
| ----------------- | ------------------------------------------------------------------ |
| `apps/web`        | Interface Angular (gestion, espace adhérent, appli livreur)        |
| `apps/api`        | API Express 5, Prisma et PostgreSQL                                |
| `apps/optim`      | Service Python de composition des paniers (module optionnel)       |
| `packages/shared` | Contrat d'API : types et schémas Zod partagés par l'API et l'écran |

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
cp .env.example .env                   # choisir POSTGRES_PASSWORD et APP_DB_PASSWORD
cp apps/api/.env.example apps/api/.env # reporter les deux mots de passe
docker compose up -d base cache
npm run db:migrer --workspace @cocagne/api # migrations + compte cocagne_api
npm run seed --workspace @cocagne/api
npm run dev:api                        # API sur http://localhost:3000
npm start                              # interface sur http://localhost:4200
```

Tout l'environnement peut aussi tourner dans Docker : `docker compose up --build`, puis
`http://localhost:8080`.

## Vérifications

```bash
npm run lint
npm run test:ci
npm run build
```

| Document                                      | Contenu                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| [Guide de développement](docs/DEVELOPMENT.md) | Installation, scripts, devcontainer, Docker, branches et conventions             |
| [CI/CD et sécurité](docs/CI-CD.md)            | Workflows GitHub Actions, livraison GHCR, Dependabot, sécurité et limites GitHub |
| [Cœur métier phase 2](docs/PHASE2.md)         | Réglages, adhérents, abonnements, dépôts, calendrier et PDF                      |
