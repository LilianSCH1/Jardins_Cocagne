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

Le dépôt est un monorepo npm (workspaces) : `apps/web` (Angular), `apps/api` (Express),
`apps/optim` (Python, plus tard) et `packages/shared` (contrat d'API partagé).

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
cp .env.example .env                   # choisir POSTGRES_PASSWORD et APP_DB_PASSWORD
cp apps/api/.env.example apps/api/.env # reporter les deux mots de passe
docker compose up -d base cache        # PostgreSQL 18 et Redis
npm run db:migrer --workspace @cocagne/api # migrations + compte cocagne_api
npm run seed --workspace @cocagne/api
npm run dev:api
npm start
```

L'interface est disponible sur `http://localhost:4200` ; elle transmet les appels `/api`
à l'API sur `http://localhost:3000` (`apps/web/proxy.conf.json`).

Si le port 5432 est déjà pris sur le poste, définir `POSTGRES_PORT` dans `.env` et
reporter ce port dans `apps/api/.env`.

## Scripts

Depuis la racine :

| Commande               | Effet                                                 |
| ---------------------- | ----------------------------------------------------- |
| `npm start`            | Serveur de développement Angular                      |
| `npm run dev:api`      | API en rechargement automatique                       |
| `npm run build`        | Build du paquet partagé, de l'API puis de l'interface |
| `npm run test:ci`      | Tests de tous les workspaces, utilisés par la CI      |
| `npm run lint`         | ESLint sur tout le monorepo                           |
| `npm run format`       | Formatage Prettier de tous les fichiers non ignorés   |
| `npm run format:check` | Vérification Prettier de l'infrastructure et de l'API |

Dans `apps/api` (`npm run <script> --workspace @cocagne/api`) :

| Commande                         | Effet                                                    |
| -------------------------------- | -------------------------------------------------------- |
| `db:nouvelle-migration -- <nom>` | Crée une migration à partir de `prisma/schema.prisma`    |
| `db:migrer`                      | Applique les migrations et crée le compte `cocagne_api`  |
| `seed`                           | Charge les jardins de démonstration (Thaon, Angers)      |
| `test:ci`                        | Tests Vitest + Supertest sur la base `DATABASE_URL_TEST` |

Les tests de l'API tournent sur une base dédiée (`cocagne_test`), migrée automatiquement
avant chaque lancement ; ils ne touchent jamais la base de développement.

### Comptes de base de données et isolation des jardins

| Variable             | Compte        | Usage                                             |
| -------------------- | ------------- | ------------------------------------------------- |
| `DATABASE_URL_ADMIN` | propriétaire  | migrations et jeu de données, jamais l'API        |
| `DATABASE_URL`       | `cocagne_api` | l'API, soumise aux politiques RLS                 |
| `APP_DB_PASSWORD`    | `cocagne_api` | mot de passe posé par `db:migrer`, hors migration |

Chaque table métier porte `jardin_id`. L'API ouvre une transaction par requête et y fixe
`app.jardin_id` (`dansJardin`) : PostgreSQL ne laisse alors voir et écrire que les lignes
de ce jardin. L'API refuse de démarrer avec un compte superutilisateur ou `BYPASSRLS`.
Le jardin vient du sous-domaine (`thaon.exemple.fr`), sinon de l'en-tête `X-Jardin`,
sinon de `JARDIN_PAR_DEFAUT` en développement. Le compte propriétaire échappe à RLS :
dans le jeu de données et les scripts, toujours filtrer explicitement sur `jardinId`.

### Connexion

Le jeu de données crée un compte par rôle, `<role>@thaon.test` (direction, salarie,
benevole, livreur, adherent), avec le mot de passe `SEED_MOT_DE_PASSE` de `apps/api/.env`. La session est un cookie httpOnly ; après 5 échecs, le compte
est bloqué 15 minutes.

### Accès de démonstration (rendus 15, 16 et 17)

L'interface n'a pas d'écran de connexion : elle ouvre d'office la session de la direction.
Le menu du compte, en haut à droite, passe à n'importe quel rôle ou au visiteur, sans mot
de passe. Le choix est retenu le temps de l'onglet.

Avec `ACCES_DEMO=true` (dans `.env` pour Docker, dans `apps/api/.env` sinon), `POST /api/v1/auth/demo`
ouvre une vraie session (cookie httpOnly) sur un compte fictif du jeu de données
(`<role>@<jardin>.test`), dans le jardin de la requête. Un vrai compte n'est jamais ouvert
sans son mot de passe. Les contrôles de rôle et l'isolation RLS s'appliquent ensuite comme
après une connexion par mot de passe (`POST /api/v1/auth/connexion`, toujours disponible).

Sans `ACCES_DEMO` (fermé par défaut, à garder ainsi hors démonstration), si l'API ne
répond pas, ou pour un rôle sans compte (réseau, partenaire), le changement d'utilisateur
marche quand même : les écrans s'ouvrent en « aperçu sans données », et l'API ne livre rien.

## Devcontainer

Ouvrir le dossier dans VS Code, puis choisir `Dev Containers: Reopen in Container`. Le conteneur fournit Node.js 24, Docker-in-Docker, les extensions Angular, Prettier, Docker et GitHub Actions, installe les dépendances avec `npm ci`, et expose les ports 4200 et 8080.

Le devcontainer ne contient aucun secret. Les commandes GitHub sont authentifiées par l'extension GitHub Actions ou par `gh auth login`.

## Docker

Environnement complet : PostgreSQL, Redis, API et interface.

```bash
docker compose up --build
```

L'interface est disponible sur `http://localhost:8080` ; Nginx transmet `/api` au
conteneur de l'API, qui applique les migrations à son démarrage. Les mots de passe
viennent du fichier `.env`, jamais de `docker-compose.yml`, et chaque image est fixée à
une version précise.

Commandes utiles :

```bash
docker compose up -d base cache   # seulement la base et Redis
docker compose logs -f api
docker compose down
docker compose build --no-cache
```

Les conteneurs de l'API et de l'interface s'exécutent sans privilèges, avec un système de
fichiers en lecture seule, sans capacités Linux et avec `no-new-privileges`. Les étapes de
construction ne sont pas présentes dans les images finales.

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
