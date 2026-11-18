# Environnement de développement

## Prérequis

| Outil                   | Version         | Usage                           |
| ----------------------- | --------------- | ------------------------------- |
| Node.js                 | 24.13.1         | Exécution locale et CI          |
| npm                     | 11 ou supérieur | Installation et scripts         |
| Docker                  | Optionnel       | Construction et test de l'image |
| VS Code ou devcontainer | Optionnel       | Environnement reproductible     |

La version de Node.js est fixée dans `.nvmrc` et dans le champ `engines` de `package.json`.

## Installation locale

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
npm start
```

L'application est disponible sur `http://localhost:4200`.

## Scripts

| Commande                   | Effet                                                   |
| -------------------------- | ------------------------------------------------------- |
| `npm start`                | Serveur de développement Angular                        |
| `npm run build`            | Build de production dans `dist/jardins-cocagne/browser` |
| `npm run watch`            | Build de développement en continu                       |
| `npm test`                 | Tests Vitest en mode interactif                         |
| `npm run test:ci`          | Tests Vitest sans surveillance, utilisés par la CI      |
| `npm run format`           | Formatage Prettier de tous les fichiers non ignorés     |
| `npm run format:check`     | Vérification Prettier de l'infrastructure               |
| `npm run ng -- <commande>` | Accès direct à Angular CLI                              |

`format:check` couvre les workflows, la documentation, `package.json`, le devcontainer et la composition Docker. Le code source existant n'est pas encore imposé à Prettier pour éviter des différences massives entre les branches en cours.

## Devcontainer

Ouvrir le dossier dans VS Code, puis choisir `Dev Containers: Reopen in Container`. Le conteneur fournit Node.js 24, Docker-in-Docker, les extensions Angular, Prettier, Docker et GitHub Actions, installe les dépendances avec `npm ci`, et expose les ports 4200 et 8080.

Le devcontainer ne contient aucun secret. Les commandes GitHub sont authentifiées par l'extension GitHub Actions ou par `gh auth login`.

## Docker

Construction et lancement local :

```bash
docker compose up --build
```

L'application est disponible sur `http://localhost:8080`. Le healthcheck interroge `/healthz`.

Commandes utiles :

```bash
docker compose logs -f
docker compose down
docker compose build --no-cache
```

Le conteneur final utilise Nginx non privilégié, écoute sur le port 8080, s'exécute avec un système de fichiers en lecture seule, abandonne toutes les capacités Linux et active `no-new-privileges`. Le conteneur de construction Node.js n'est pas présent dans l'image finale.

Pour tester l'image publiée par la CD :

```bash
docker login ghcr.io
docker pull ghcr.io/liliansch1/jardins_cocagne:latest
docker run --rm -p 8080:8080 ghcr.io/liliansch1/jardins_cocagne:latest
```

## Branches et commits

| Branche     | Usage                                 |
| ----------- | ------------------------------------- |
| `main`      | Version stable et livrable            |
| `dev`       | Intégration des fonctionnalités       |
| `feature/*` | Nouvelle fonctionnalité               |
| `fix/*`     | Correction non urgente                |
| `hotfix/*`  | Correction urgente depuis `main`      |
| `chore/*`   | Outillage, configuration, dépendances |

Préfixes de commit recommandés :

```text
feat: nouvelle fonctionnalité
fix: correction de comportement
core: socle applicatif, routage, session
docs: documentation
test: tests
ci: workflows GitHub Actions
build: Docker, dépendances de build
chore: maintenance et outillage
security: correction de sécurité
perf: amélioration de performance
```

Une pull request doit passer la CI avant fusion. La CD publie ensuite l'image depuis `main` ou depuis un tag de version.

## Documentation du code

Le projet est écrit en TypeScript et Angular. Les blocs de documentation suivent la syntaxe JSDoc/TSDoc, équivalent TypeScript de PHPDoc :

```ts
/**
 * Applique le rôle simulé et ouvre l'écran d'accueil correspondant.
 *
 * @param role Rôle à activer.
 * @returns Rien.
 * @author Équipe Jardins de Cocagne
 */
```

Les fichiers contiennent uniquement de la documentation de API, sans commentaire d'implémentation. La documentation d'infrastructure est centralisée dans `docs/`.

## Dépannage local

| Symptôme                          | Piste                                                                             |
| --------------------------------- | --------------------------------------------------------------------------------- |
| Version de Node.js incorrecte     | `nvm use`, puis `node -v`                                                         |
| Dépendances incohérentes          | `npm ci` remplace `node_modules` depuis le lockfile                               |
| Port 4200 occupé                  | `npm start -- --port 4201`                                                        |
| Port 8080 occupé                  | Modifier la correspondance de ports dans `docker-compose.yml`                     |
| Conteneur unhealthy               | `docker logs jardins-cocagne-web-1`, puis tester `/healthz`                       |
| Prettier modifie trop de fichiers | Formater uniquement les fichiers concernés avec `npx prettier --write <fichiers>` |
