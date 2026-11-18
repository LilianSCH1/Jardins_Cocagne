# Jardins_Cocagne

Plateforme de gestion des Jardins de Cocagne : une interface Angular, une API Express et
une base PostgreSQL partagée par tous les jardins du réseau.

## Structure du dépôt

| Dossier           | Contenu                                                            |
| ----------------- | ------------------------------------------------------------------ |
| `apps/web`        | Interface Angular (gestion, espace adhérent, appli livreur)        |
| `apps/api`        | API Express 5, Prisma et PostgreSQL                                |
| `apps/optim`      | Service Python de composition des paniers (module optionnel)       |
| `packages/shared` | Contrat d'API : types et schémas Zod partagés par l'API et l'écran |

## Lancer en local

```bash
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
