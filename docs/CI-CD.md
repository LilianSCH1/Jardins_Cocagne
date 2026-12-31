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

## Pourquoi Bun en CI plutôt que npm ?

Les dépendances et les scripts de la CI tournent avec **Bun** parce que
`bun install --frozen-lockfile` est beaucoup plus rapide que `npm ci` et que les
scripts (`lint`, `tests`, `build`) démarrent plus vite. Sur ce projet, l'installation
passe d'environ 13 secondes à moins de 3 secondes.

Quelques précisions pour que ce soit clair :

- Node.js 24 reste installé à côté : Prisma, Angular et certains outils de build en ont
  besoin.
- Le développement local et le professeur continuent d'utiliser npm normalement avec
  `package-lock.json` ; rien ne change pour eux.
- La CI utilise `bun.lock`, généré depuis `package-lock.json`. Quand on ajoute ou met à
  jour une dépendance, il faut mettre à jour les deux : `npm install` puis `bun install`,
  et committer les deux fichiers de verrouillage.
- `npm audit` reste utilisé : c'est lui qui vérifie les vulnérabilités de production
  (l'audit bloquant de la CI). Bun sert uniquement à installer et exécuter.
- Bun n'exécute pas les scripts des workspaces par défaut. La CI lance donc explicitement
  `packages/shared` et `prisma:generate` juste après l'installation.
- La version de Bun est fixée à 1.4.2 dans le workflow pour que les exécutions soient
  reproductibles, et le cache des paquets Bun est conservé entre les exécutions.

## Intégration continue (CI)

Sur Node.js 24, la CI enchaîne :

1. `npm audit --omit=dev --audit-level=high` pour les vulnérabilités des dépendances de production ;
2. `bun install --frozen-lockfile` pour installer exactement les versions de `bun.lock` ;
3. compilation du paquet partagé et génération du client Prisma ;
4. `bun run lint` et `bun run format:check` ;
5. les migrations sur une base PostgreSQL vierge, puis les tests API (isolation RLS comprise) et web ;
6. la compilation de production du partagé, de l'API et de l'interface.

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
