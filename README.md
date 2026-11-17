# Jardins_Cocagne

Application Angular de gestion des Jardins de Cocagne.

## Lancer en local

```bash
nvm use
npm ci
npm start
```

L'application est disponible sur `http://localhost:4200`. Le menu de compte permet de
changer de rôle pour tester le front office, la gestion, l'application livreur et l'accès
API. Le menu est le même pour tous les rôles : vertical, fixe et sur toute la hauteur de
l'écran. Seuls ses liens et son pied de page changent selon le rôle.

## Environnement de développement

Node.js 24 est requis. La version est fixée dans `.nvmrc` et vérifiée par la CI.

```bash
npm run test:ci
npm run build
docker compose up --build
```

| Document                                      | Contenu                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| [Guide de développement](docs/DEVELOPMENT.md) | Installation, scripts, devcontainer, Docker, branches et conventions             |
| [CI/CD et sécurité](docs/CI-CD.md)            | Workflows GitHub Actions, livraison GHCR, Dependabot, sécurité et limites GitHub |

Les workflows couvrent les commits, pull requests, fusions, contributions, dépendances
Dependabot, exécutions manuelles et une vérification hebdomadaire. L'image est publiée sur
`ghcr.io/liliansch1/jardins_cocagne` depuis `main` et les tags `vX.Y.Z`.
