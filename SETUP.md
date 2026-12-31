# Mise en place du projet

Ce document garde une trace rapide de la création initiale du projet. Pour installer ou
lancer le projet aujourd'hui, suivre plutôt le [README](README.md) ou le
[guide de développement](docs/DEVELOPMENT.md).

## Le départ

Le dépôt contenait seulement un `README.md`. Le projet a été créé avec Angular CLI dans
ce même dépôt, puis complété par l'API Express, Prisma et PostgreSQL.

```bash
ng new jardins-cocagne --directory . --skip-git --defaults --style=css --ssr=false --routing=false
```

Le `README.md` d'origine a été mis de côté pendant la génération pour éviter le conflit
créé par Angular, puis remis en place.

## Pourquoi Angular 21 ?

Angular 22 demandait Node.js 24.15.0 ou plus, alors que le poste était en 24.13.1. Le
projet est donc resté sur Angular 21, compatible avec la version de Node.js de
l'équipe. Pour passer à Angular 22 plus tard, il faudra d'abord mettre à jour Node.js,
puis lancer `ng update @angular/core@22 @angular/cli@22`.

## Ce qui a suivi

Le projet Angular initial est devenu un monorepo npm :

- `apps/web` : interface Angular ;
- `apps/api` : API Express, Prisma et PostgreSQL ;
- `packages/shared` : types et schémas Zod partagés ;
- `apps/optim` : emplacement prévu pour un futur service Python, pas encore utilisé.

Les dépendances s'installent avec `npm ci`, l'environnement local se prépare avec
`npm run setup` et le projet se lance avec `npm run dev`.
