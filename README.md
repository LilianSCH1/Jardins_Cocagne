# Jardins de Cocagne

Plateforme de gestion pour les Jardins de Cocagne : une interface Angular, une API Express
et une base PostgreSQL. Chaque jardin du réseau a ses propres données, isolées des autres.

Projet SAÉ 5 — BUT3 Informatique — Lilian Schmitt et Axel Lalaut.

## Ce que fait le projet

- **Gestion** : adhérents, adhésions, paniers et abonnements, dépôts, tournées,
  calendrier des livraisons et PDF (feuilles de route, listes de préparation).
- **Rôles** : visiteur, adhérent, livreur, bénévole, salarié, direction, réseau et
  partenaire. Le menu et les accès changent selon le rôle.
- **API sécurisée** : sessions par cookie, protection CSRF, validation Zod, mots de passe
  hachés avec argon2 et isolation des jardins par PostgreSQL (RLS).
- **Accès de démonstration** : l'interface ouvre directement la direction, et le menu du
  compte permet de passer d'un rôle à l'autre sans mot de passe (quand `ACCES_DEMO=true`).

Ce qui reste à faire côté interface est listé dans [docs/PHASE3.md](docs/PHASE3.md).

## Structure du dépôt

| Dossier           | Contenu                                                      |
| ----------------- | ------------------------------------------------------------ |
| `apps/web`        | Interface Angular (gestion, espace adhérent, appli livreur)  |
| `apps/api`        | API Express 5, Prisma et PostgreSQL                          |
| `apps/optim`      | Emplacement prévu pour un futur service Python (non utilisé) |
| `packages/shared` | Types et schémas Zod partagés entre l'API et l'interface     |
| `docs`            | Guide de développement, phases, CI/CD et modélisation        |

Stack : Angular 21, Node.js 24, TypeScript 5.9, Angular Material, Vitest, Docker.

## Démarrage rapide

Il faut Node.js 24.13.1 (version dans `.nvmrc`), npm 11 ou plus, et Docker démarré.

```bash
git clone https://github.com/LilianSCH1/Jardins_Cocagne.git
cd Jardins_Cocagne
nvm use
npm ci
npm run setup   # crée les .env, lance PostgreSQL/Redis/Mailpit, migre et charge la démo
npm run dev     # lance l'API et l'interface
```

Ensuite :

- Interface : http://localhost:4200
- API : http://localhost:3000/api/sante
- Boîte mail de développement (Mailpit) : http://localhost:8025

`npm run setup` peut être relancé sans risque en développement : il remet le jeu de
données de démonstration à zéro. Pour une installation manuelle, voir
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

Tout peut aussi tourner dans Docker :

```bash
docker compose up --build
```

L'interface est alors sur http://localhost:8080.

## Vérifier le projet

```bash
npm run lint      # règles de qualité du code
npm run test:ci   # tests API (Vitest + Supertest) et web (Vitest)
npm run build     # compilation production des trois workspaces
```

## Documentation

| Document                                      | À quoi ça sert                                                       |
| --------------------------------------------- | -------------------------------------------------------------------- |
| [Guide de développement](docs/DEVELOPMENT.md) | Installation, scripts, comptes, accès démo, Docker et Git            |
| [Phase 2 — cœur métier](docs/PHASE2.md)       | Ce qui est en place pour la gestion et les règles du calendrier      |
| [Phase 3 — espace adhérent](docs/PHASE3.md)   | API adhérent (inscription, absences, iCal, e-mails) et front restant |
| [CI/CD et sécurité](docs/CI-CD.md)            | Workflows GitHub, publication de l'image et sécurité                 |
| [Modélisation E/A](docs/MODELE_EA.md)         | Modèle entité/association définitif et cardinalités                  |
| [Mise en place initiale](SETUP.md)            | Historique court du démarrage du projet                              |
