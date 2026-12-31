# Guide de développement

## Prérequis

| Outil   | Version         | Rôle                                  |
| ------- | --------------- | ------------------------------------- |
| Node.js | 24.13.1         | Version fixée dans `.nvmrc`           |
| npm     | 11 ou supérieur | Installation et scripts               |
| Docker  | —               | PostgreSQL, Redis et Mailpit          |
| VS Code | Optionnel       | Devcontainer disponible dans le dépôt |

## Installation

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
npm run setup   # prépare l'environnement et la base de démo
npm run dev     # lance l'API et l'interface
```

Ce que fait `npm run setup` :

1. crée `.env` et `apps/api/.env` s'ils manquent, avec des mots de passe de dev générés ;
2. démarre PostgreSQL, Redis et Mailpit avec Docker Compose ;
3. attend que la base soit prête et crée la base de test `cocagne_test` ;
4. applique les migrations Prisma et crée le compte `cocagne_api` ;
5. charge le jeu de données de démonstration (Thaon et Angers).

Une fois lancé : interface sur http://localhost:4200, API sur http://localhost:3000,
Mailpit sur http://localhost:8025. L'interface envoie ses appels `/api` vers l'API grâce
à `apps/web/proxy.conf.json`.

### Installation manuelle

```bash
cp .env.example .env                    # choisir POSTGRES_PASSWORD et APP_DB_PASSWORD
cp apps/api/.env.example apps/api/.env  # reporter les deux mots de passe
docker compose up -d base cache courrier
npm run db:migrer --workspace @cocagne/api
npm run seed --workspace @cocagne/api
npm run dev:api
npm start
```

Si le port 5432 est déjà pris, changer `POSTGRES_PORT` dans `.env` et reporter ce port
dans `apps/api/.env`.

## Scripts utiles

Depuis la racine :

| Commande               | Effet                                               |
| ---------------------- | --------------------------------------------------- |
| `npm run setup`        | Prépare l'environnement local et la base de démo    |
| `npm run dev`          | Lance l'API et l'interface Angular ensemble         |
| `npm start`            | Lance seulement l'interface Angular                 |
| `npm run dev:api`      | Lance seulement l'API avec rechargement automatique |
| `npm run build`        | Compile `shared`, l'API puis l'interface            |
| `npm run test:ci`      | Lance tous les tests (utilisé par la CI)            |
| `npm run lint`         | Vérifie le code avec ESLint                         |
| `npm run format`       | Formate le code avec Prettier                       |
| `npm run format:check` | Vérifie le formatage des fichiers d'infrastructure  |

Dans `apps/api` :

| Commande                         | Effet                                                   |
| -------------------------------- | ------------------------------------------------------- |
| `db:migrer`                      | Applique les migrations et crée le compte `cocagne_api` |
| `db:nouvelle-migration -- <nom>` | Crée une migration à partir de `schema.prisma`          |
| `seed`                           | Recharge les jardins de démonstration                   |
| `test:ci`                        | Tests API sur la base dédiée `cocagne_test`             |

Les tests API ne touchent jamais la base de développement : ils utilisent `cocagne_test`,
vidée et migrée avant chaque lancement.

## Comptes et accès de démonstration

Le jeu de données crée les comptes de Thaon : `direction@thaon.test`,
`salarie@thaon.test`, `benevole@thaon.test`, `livreur@thaon.test` et `adherent@thaon.test`
(Angers a seulement `direction@angers.test` et `adherent@angers.test`). Leur mot de passe
est `SEED_MOT_DE_PASSE` dans `apps/api/.env`.

Pour les rendus, l'interface n'affiche pas d'écran de connexion : elle ouvre la direction
par défaut. Le menu en haut à droite permet de changer de rôle sans mot de passe.

- Avec `ACCES_DEMO=true`, `POST /api/v1/auth/demo` ouvre une vraie session sur un compte
  fictif (`<role>@<jardin>.test`). Les contrôles de rôle et l'isolation des jardins
  s'appliquent normalement.
- Un vrai compte n'est jamais ouvert sans mot de passe : la connexion classique reste
  disponible sur `POST /api/v1/auth/connexion`.
- Après 5 échecs de connexion, un compte est bloqué 15 minutes.
- Sans `ACCES_DEMO`, l'interface fonctionne quand même en « aperçu sans données ».

## Isolation des jardins

Chaque table métier a une colonne `jardin_id`. L'API se connecte avec le compte
`cocagne_api`, qui n'est ni superutilisateur ni `BYPASSRLS` : pour chaque requête, une
transaction fixe `app.jardin_id` et PostgreSQL ne laisse voir que les lignes du jardin
courant.

- `DATABASE_URL_ADMIN` : compte propriétaire, réservé aux migrations et au jeu de données.
- `DATABASE_URL` : compte `cocagne_api`, utilisé par l'API.
- Le jardin vient du sous-domaine (`thaon.exemple.fr`), sinon de l'en-tête `X-Jardin`,
  sinon de `JARDIN_PAR_DEFAUT` en développement.

## Docker

```bash
docker compose up --build      # tout l'environnement, interface sur :8080
docker compose up -d base cache courrier
docker compose logs -f api
docker compose down
```

Les conteneurs tournent sans privilèges, avec un système de fichiers en lecture seule et
sans capacités Linux. Les mots de passe viennent de `.env`, jamais de `docker-compose.yml`.

Le devcontainer VS Code fournit Node.js 24 et Docker-in-Docker ; il n'est pas obligatoire.

## Git et conventions

- `main` : version stable, livrable (protégée par PR).
- `dev` : intégration des fonctionnalités terminées.
- `feature/<nom>` : une branche par fonctionnalité, fusionnée dans `dev`.
- `fix/<nom>` ou `hotfix/<nom>` : corrections.

Préfixes de commit utilisés : `feat`, `fix`, `docs`, `test`, `chore`, `build`, `ci`,
`security`, `perf`.

Le code est en TypeScript. Les blocs de documentation utilisent JSDoc/TSDoc ; les
explications d'infrastructure sont dans `docs/`.

## Dépannage

| Problème                    | Solution                                                        |
| --------------------------- | --------------------------------------------------------------- |
| Mauvaise version de Node.js | `nvm use`, puis vérifier `node -v`                              |
| Dépendances incohérentes    | `npm ci` réinstalle depuis `package-lock.json`                  |
| Port 4200 occupé            | `npm start -- --port 4201`                                      |
| Port 5432 occupé            | Changer `POSTGRES_PORT` dans `.env` et `apps/api/.env`          |
| Docker ne démarre pas       | Vérifier que Docker Desktop est lancé, relancer `npm run setup` |
| Conteneur web unhealthy     | `docker logs jardins-cocagne-web-1`, puis tester `/healthz`     |
