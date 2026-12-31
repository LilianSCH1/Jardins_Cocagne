# CI/CD et sécurité

Le projet utilise GitHub Actions pour vérifier chaque modification et publier l'image
Docker de l'application.

## Les workflows

| Workflow    | Fichier                             | Quand il tourne                                            | Ce qu'il fait                                               |
| ----------- | ----------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| CI          | `.github/workflows/ci.yml`          | push sur `dev`/`main` et branches `feature/*`, `fix/*`, PR | audit, formatage, tests et build                            |
| CD          | `.github/workflows/cd.yml`          | push sur `main`, tag `vX.Y.Z`, lancement manuel            | construit et publie l'image sur GHCR                        |
| Conteneur   | `.github/workflows/container.yml`   | PR qui modifie Docker ou les workflows                     | construit l'image et vérifie `/healthz`, sans la publier    |
| Maintenance | `.github/workflows/maintenance.yml` | chaque lundi et lancement manuel                           | audit complet et liste des paquets obsolètes                |
| Dependabot  | `.github/dependabot.yml`            | chaque lundi                                               | ouvre des PR de mise à jour (npm, Actions, Docker, VS Code) |

## Intégration continue (CI)

Sur Node.js 24, la CI enchaîne :

1. `npm audit --omit=dev --audit-level=high` pour les vulnérabilités des dépendances de production ;
2. `npm ci` pour installer exactement les versions du lockfile ;
3. `npm run lint` et `npm run format:check` ;
4. les migrations sur une base PostgreSQL vierge, puis les tests API (isolation RLS comprise) et web ;
5. `npm run build` pour vérifier la compilation de production.

Les branches de fonctionnalité passent par la pull request : elles ne déclenchent plus un
deuxième passage de CI à chaque push.

Aucun secret n'est utilisé par la CI. Sur une pull request, les anciennes exécutions sont
annulées automatiquement.

## Livraison continue (CD)

L'image est publiée sur GitHub Container Registry : `ghcr.io/liliansch1/jardins_cocagne`.

| Événement        | Tags publiés                            |
| ---------------- | --------------------------------------- |
| push sur `main`  | `latest`, `main`, `sha-<court>`         |
| tag `v1.2.3`     | `1.2.3`, `1.2`, `v1.2.3`, `sha-<court>` |
| lancement manuel | selon la branche ou le tag choisi       |

L'image est construite pour `linux/amd64` pour rester rapide et économe en minutes GitHub.
Elle contient une provenance et un SBOM.

Pour créer une version :

```bash
git switch main
git pull
git tag v1.0.0
git push origin v1.0.0
```

## Maintenance et Dependabot

Le lundi, la maintenance vérifie les dépendances sans les réinstaller : l'audit de
production est bloquant, l'audit complet et la liste des paquets obsolètes sont juste
informatifs. Dependabot ouvre des PR groupées, relues et fusionnées à la main (pas de
merge automatique).

## Sécurité

- le jeton GitHub est en lecture seule pour la CI, en écriture des packages uniquement
  pour la CD ;
- les actions tierces sont épinglées par SHA ;
- aucune donnée sensible n'est stockée dans le dépôt : les mots de passe viennent de `.env` ;
- les images Docker tournent sans privilèges, avec système de fichiers en lecture seule et
  capacités Linux supprimées ;
- l'API ajoute des en-têtes HTTP de sécurité (CSP, `X-Frame-Options`, etc.) ;
- la CSP de Nginx autorise Google Fonts et les styles inline nécessaires à Angular Material.

## Dépannage

| Problème                    | Piste                                                           |
| --------------------------- | --------------------------------------------------------------- |
| `npm audit` échoue en CI    | mettre à jour la dépendance concernée dans une PR dédiée        |
| `format:check` échoue       | lancer `npm run format`, relire le diff puis pousser            |
| CD refusée par GHCR         | vérifier `packages: write` et les réglages du package           |
| Image qui ne démarre pas    | `docker logs`, puis tester le healthcheck `/healthz`            |
| Workflow planifié désactivé | le relancer manuellement après une longue période sans activité |

## Bonnes pratiques GitHub

Pour `main` et `dev`, il est conseillé d'activer : PR obligatoire, une approbation
minimum, statut `CI / verify` requis, fusion linéaire ou squash, suppression de la branche
après fusion, et interdiction du force push.
