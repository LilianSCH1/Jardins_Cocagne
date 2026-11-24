# Phase 2 — cœur métier

## Périmètre livré

| Semaine | Module               | API                                                          | Interface                            |
| ------- | -------------------- | ------------------------------------------------------------ | ------------------------------------ |
| S4      | Jardin, saisons      | `/api/v1/reglages`                                           | Réglages                             |
| S4      | Adhérents, adhésions | `/adherents`, `/categories`, `/types-adhesion`, `/adhesions` | Adhérents                            |
| S5      | Paniers, abonnements | `/produits`, `/abonnements`                                  | Abonnements                          |
| S5      | Dépôts, tournées     | `/depots`, `/tournees`                                       | Dépôts et tournées (glisser-déposer) |
| S6      | Calendrier           | `/abonnements/:id/calendrier`, `/livraisons`                 | Calendrier FullCalendar              |
| S6      | Documents terrain    | `/tournees/:id/feuille-de-route`                             | Listes et feuilles de route PDF      |

## Règles du calendrier

Le module `apps/api/src/moteur-calendrier.ts` est pur et testé sans base :

- placement sur le jour de la tournée ;
- semaine fermée sautée en entier ;
- férié décalé : vendredi vers jeudi, lundi vers mardi, sinon lendemain ;
- jamais de samedi ni de dimanche ;
- quinzaine filtrée sur la parité de la semaine ISO ;
- arrêt au nombre demandé, avec `manquantes` si la saison est trop courte ;
- tests 25, 20 et 17 livraisons, Ascension et semaine fermée.

Les jours fériés français sont lus avec `date-holidays`. Le Vendredi saint et le
26 décembre sont ajoutés pour l'Alsace-Moselle.

## Sécurité

- **CSRF** : `GET /api/v1/auth/csrf` pose un cookie lisible same-origin et renvoie un
  jeton. Toute écriture doit envoyer `X-CSRF-Token`. L'intercepteur Angular le fait
  automatiquement.
- **RLS** : chaque requête ouvre une transaction et fixe `app.jardin_id`. La fiche
  `jardins` a une politique d'écriture limitée au jardin courant.
- **Verrous SQL** : `FOR UPDATE` sur le dépôt avant de compter les abonnements, sur
  l'abonnement avant de générer le calendrier, et sur la tournée avant de réordonner
  les arrêts.
- **Mots de passe de dépôt** : hachés avec argon2, jamais renvoyés par l'API.
- **Validation** : schémas Zod partagés et format d'erreur commun
  `{ erreur: { code, message, details? } }`.

## Recette du jalon

1. `npm run db:migrer --workspace @cocagne/api`, puis `npm run seed --workspace @cocagne/api`.
2. Se connecter avec `direction@thaon.test`.
3. Réglages : créer la saison 2027 et une semaine fermée.
4. Adhérents : créer un adhérent et son adhésion.
5. Dépôts et tournées : créer un dépôt, une tournée, puis glisser les arrêts dans l'ordre.
6. Abonnements : créer un panier, puis un abonnement avec 25 livraisons.
7. Calendrier : générer, vérifier 25 dates, déplacer une date à la souris.
8. PDF : télécharger la feuille de route et la liste de préparation.

Le test `apps/api/tests/demo-metier.test.ts` rejoue ce parcours sur la base de test.
