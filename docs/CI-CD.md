# CI/CD, sécurité et conteneurs

Ce document décrit l'automatisation GitHub du projet : tests, construction, publication de l'image conteneur, audits hebdomadaires et mises à jour Dependabot.

## Vue d'ensemble

```mermaid
flowchart LR
  A[Commit ou pull request] --> B[CI]
  B --> C{Tests, build et audit OK ?}
  C -->|oui| D[Revue et fusion]
  D --> E[CD sur main]
  G[Tag vX.Y.Z] --> E
  E --> F[Image GHCR]
  H[Cron du lundi] --> B
  I[Dependabot] --> B
  H --> J[Maintenance]
```

| Élément     | Fichier                             | Déclencheurs                                                                                                                             | Rôle                                                                                                       |
| ----------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| CI          | `.github/workflows/ci.yml`          | Push sur `main`, `dev`, `feature/**`, `fix/**`, `hotfix/**`, `chore/**` ; pull requests ; merge group ; cron du lundi ; lancement manuel | Audit des dépendances de production, formatage de l'infrastructure, tests unitaires et build de production |
| CD          | `.github/workflows/cd.yml`          | Push sur `main` ; tags `v*.*.*` ; lancement manuel depuis `main` ou un tag                                                               | Construction et publication de l'image sur GHCR, avec provenance et SBOM                                   |
| Maintenance | `.github/workflows/maintenance.yml` | Cron du lundi ; lancement manuel                                                                                                         | Audit complet des dépendances et liste des paquets obsolètes                                               |
| Dependabot  | `.github/dependabot.yml`            | Chaque lundi                                                                                                                             | Pull requests npm, GitHub Actions, Docker et devcontainer                                                  |

## Intégration continue

Le workflow `CI` s'exécute sur Node.js 24, dont la version est lue dans `.nvmrc`. Le cache npm est activé pour éviter de retélécharger les paquets à chaque exécution.

Étapes du job `verify` :

1. Récupération du dépôt sans conserver les identifiants Git dans la configuration locale.
2. Installation de Node.js 24 et restauration du cache npm.
3. Audit bloquant des dépendances de production avec `npm audit --omit=dev --audit-level=high`.
4. Installation reproductible avec `npm ci`.
5. Vérification Prettier des fichiers d'infrastructure avec `npm run format:check`.
6. Exécution des tests Vitest avec `npm run test:ci`.
7. Compilation de production avec `npm run build`.

La concurrence annule les exécutions obsolètes sur les pull requests. Les exécutions sur `main` et les exécutions planifiées ne sont pas annulées. Aucun secret n'est utilisé par la CI. Une pull request provenant d'un fork reçoit donc un jeton en lecture seule et ne peut pas publier de contenu.

Le déclencheur `merge_group` prépare l'utilisation d'une merge queue. Le workflow ne fait rien de particulier si la fonctionnalité n'est pas activée.

## Livraison continue

Le workflow `CD` publie une image sur GitHub Container Registry :

```text
ghcr.io/liliansch1/jardins_cocagne
```

Il s'exécute après un push sur `main` ou après la création d'un tag `vX.Y.Z`. Un lancement manuel depuis une autre branche est ignoré par la condition du job.

| Événement                      | Tags publiés                            |
| ------------------------------ | --------------------------------------- |
| Push sur `main`                | `latest`, `main`, `sha-<court>`         |
| Tag `v1.2.3`                   | `1.2.3`, `1.2`, `v1.2.3`, `sha-<court>` |
| Lancement manuel depuis `main` | `latest`, `main`, `sha-<court>`         |

L'image est construite pour `linux/amd64`. Cela limite le temps de construction, le stockage du cache GitHub Actions et la bande passante GHCR. Pour ajouter ARM64, ajouter `linux/arm64` à `platforms` et prévoir un temps de construction plus long.

La construction utilise Buildx, un cache GitHub Actions en mode minimal, la provenance maximale et un SBOM. Elle est liée au dépôt par le label `org.opencontainers.image.source`.

Pour récupérer l'image en local :

```bash
docker login ghcr.io
docker pull ghcr.io/liliansch1/jardins_cocagne:latest
docker run --rm -p 8080:8080 ghcr.io/liliansch1/jardins_cocagne:latest
```

Le paquet GHCR est privé par défaut. Le `GITHUB_TOKEN` du workflow dispose de `packages: write`. En local, utiliser un jeton personnel disposant de `read:packages`. Le package peut ensuite être rendu public dans les réglages GitHub du package.

Créer une version :

```bash
git switch main
git pull
git tag v1.0.0
git push origin v1.0.0
```

## Validation du conteneur

Le workflow `Container` construit l'image sans la publier lorsqu'une pull request modifie `Dockerfile`, `.dockerignore`, `docker/**`, `docker-compose.yml` ou les workflows de conteneur. Il démarre ensuite le conteneur avec les mêmes restrictions que la composition locale, vérifie `/healthz`, puis l'arrête. Il ne s'exécute pas sur les pull requests purement applicatives, ce qui évite de consommer des minutes pour chaque changement de code. Le cache GitHub Actions du workflow de CD est réutilisé.

## Maintenance hebdomadaire

Le workflow `Maintenance` tourne chaque lundi à 04:23 UTC et peut être lancé manuellement. Il vérifie les dépendances sans installer les paquets, ce qui réduit le temps d'exécution.

| Étape               | Comportement                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ |
| Audit de production | Bloquant en cas de vulnérabilité haute ou critique                                   |
| Audit complet       | Informatif, car les vulnérabilités restantes concernent surtout l'outillage de build |
| Paquets obsolètes   | Informatif, sans échec du workflow                                                   |

L'audit complet est volontairement non bloquant : une vulnérabilité dans un outil de développement ne doit pas empêcher une correction urgente de l'application. L'audit de production reste bloquant.

## Dependabot

Dependabot ouvre des pull requests chaque lundi, avec au maximum cinq PR npm, trois PR GitHub Actions, deux PR Docker et une PR devcontainer. Les mises à jour mineures et correctives d'Angular, des tests et de l'outillage sont regroupées pour limiter le bruit et la consommation de minutes.

Chaque PR Dependabot déclenche la CI. Aucun merge automatique n'est activé : une mise à jour de dépendance doit être relue, testée et fusionnée manuellement.

Les actions GitHub sont épinglées par SHA de commit. Dependabot met à jour ces SHA. Correspondance actuelle :

| Action                       | Version | SHA                                        |
| ---------------------------- | ------- | ------------------------------------------ |
| `actions/checkout`           | 7.0.1   | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node`         | 7.1.0   | `949feb2413d6458794dcd2491c4babbbce0c15c1` |
| `docker/setup-buildx-action` | 4.4.1   | `f87e5991a6d7451dcb8d9637bfbc97413f497069` |
| `docker/login-action`        | 4.8.0   | `8aa5831fb8d48d8f76594c7ddde61ae58019f550` |
| `docker/metadata-action`     | 6.2.0   | `dc802804100637a589fabce1cb79ff13a1411302` |
| `docker/build-push-action`   | 7.4.0   | `c3c9e263c25d99ce0380d002d59b67737d91b0dc` |

## Sécurité

| Mesure                     | Mise en œuvre                                                                                                           |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Moindre privilège          | `contents: read` pour la CI et la maintenance ; `packages: write` uniquement pour la CD                                 |
| Jeton Git                  | `persist-credentials: false` sur tous les checkouts                                                                     |
| Actions tierces            | Épinglage par SHA, versions documentées, mises à jour Dependabot                                                        |
| Secrets                    | Aucun secret applicatif ; seul le `GITHUB_TOKEN` est utilisé                                                            |
| Pull requests de fork      | Déclencheur `pull_request`, jamais `pull_request_target`                                                                |
| Dépendances                | Audit de production bloquant, audit complet hebdomadaire                                                                |
| Conteneur                  | Build multi-étapes, Nginx non privilégié, système de fichiers en lecture seule, capacités supprimées                    |
| Chaîne d'approvisionnement | Provenance et SBOM attachés à l'image                                                                                   |
| En-têtes HTTP              | CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` |
| Cache et journaux          | Pas d'artefact de build stocké, cache Docker minimal, journaux Nginx vers la sortie standard                            |

La CSP autorise Google Fonts et les styles inline nécessaires à Angular Material. Si une API est ajoutée, compléter `connect-src` dans `docker/nginx.conf` avec l'origine exacte de l'API.

CodeQL et la revue des dépendances GitHub ne sont pas inclus : le dépôt est privé et ces fonctions demandent GitHub Advanced Security. Elles pourront être ajoutées si le dépôt devient public ou si l'établissement fournit GHAS.

## Limites GitHub et budget

Le dépôt est privé et chaque exécution consomme des minutes Actions. La configuration limite la consommation :

- pas d'artefact de build envoyé à chaque CI ;
- audit hebdomadaire sans `npm ci` ;
- cache npm et cache Docker en mode minimal ;
- concurrence annulée sur les pull requests ;
- nombre de PR Dependabot plafonné ;
- une seule architecture pour l'image ;
- une CI hebdomadaire, une maintenance hebdomadaire et des déclenchements uniquement sur les branches utiles.

Sur une offre GitHub Pro, vérifier régulièrement `Settings > Billing and plans` pour suivre les minutes Actions, le stockage des packages et le stockage du cache. Les workflows planifiés sont désactivés après soixante jours sans activité sur le dépôt : un commit ou un lancement manuel les réactive.

Pour supprimer un cache devenu inutile : `Settings > Actions > Caches`. Pour supprimer d'anciennes versions d'image : page du package dans GHCR, puis `Package settings > Manage versions`.

## Protection de branche recommandée

Configurer `main` et `dev` avec :

- pull request obligatoire avant fusion ;
- au moins une approbation ;
- statut `CI / verify` obligatoire ;
- fusion linéaire ou squash ;
- suppression de la branche après fusion ;
- interdiction du force push et de la suppression de branche ;
- administrateurs soumis aux règles.

Sans ces règles, un push direct sur `main` peut publier une image sans revue. La CD ne remplace pas la protection de branche.

## Dépannage

| Symptôme                  | Piste                                                                           |
| ------------------------- | ------------------------------------------------------------------------------- |
| `npm audit` échoue en CI  | Identifier la dépendance, mettre à jour ou documenter le cas dans une PR dédiée |
| `format:check` échoue     | Lancer `npm run format`, puis relire le diff                                    |
| Node.js local incorrect   | `nvm use` lit `.nvmrc`                                                          |
| CD refusée par GHCR       | Vérifier `packages: write`, les réglages du package et la politique du dépôt    |
| Image non démarrée        | `docker logs`, puis vérifier le healthcheck sur `/healthz`                      |
| Workflow planifié inactif | Relancer manuellement après une longue période sans activité                    |
