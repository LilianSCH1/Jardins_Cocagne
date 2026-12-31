# Phase 2 — le cœur métier

Cette phase couvre la gestion quotidienne du jardin : réglages, adhérents, abonnements,
dépôts, tournées et calendrier.

## Ce qui est en place

| Module                 | API                                                          | Écran dans l'application      |
| ---------------------- | ------------------------------------------------------------ | ----------------------------- |
| Jardin et saisons      | `/api/v1/reglages`                                           | Réglages                      |
| Adhérents et adhésions | `/adherents`, `/categories`, `/types-adhesion`, `/adhesions` | Adhérents                     |
| Paniers et abonnements | `/produits`, `/abonnements`                                  | Abonnements                   |
| Dépôts                 | `/depots`                                                    | Dépôts                        |
| Tournées et arrêts     | `/tournees`                                                  | Tournées (glisser-déposer)    |
| Calendrier             | `/abonnements/:id/calendrier`, `/livraisons`                 | Calendrier                    |
| Documents terrain      | `/tournees/:id/feuille-de-route`                             | PDF liste et feuille de route |

## Alignement avec la modélisation définitive

Le schéma Prisma et l'API suivent maintenant le modèle E/A rendu :

- les rôles et permissions sont en tables (`roles`, `permissions`, `role_permissions`) et
  un utilisateur peut cumuler plusieurs rôles (`utilisateur_roles`) ;
- une fermeture est une période (`dateDebut`, `dateFin`, `type`) et un report par tournée
  peut être enregistré (`decalages_fermetures`, association DÉCALER) ;
- la fiche jardin, les adhérents (CLIENT), adhésions, produits et dépôts ont leurs
  attributs complets ;
- un adhérent peut avoir plusieurs abonnements sur le même produit, la tournée est
  obligatoire et la fréquence `mensuelle` est gérée (`semaineDuMois`) ;
- chaque livraison garde le dépôt et la tournée réels (`depotId`, `tourneeId`), ainsi
  que sa date d'origine et son motif en cas de report.

## Règles du calendrier

Le calcul est dans `apps/api/src/moteur-calendrier.ts`, sans base de données, donc facile à
tester :

- une livraison se place le jour de la tournée ;
- une semaine fermée est sautée en entier ;
- un jour férié décale la livraison : vendredi vers jeudi, lundi vers mardi, sinon le
  lendemain ;
- jamais de livraison le samedi ni le dimanche ;
- en quinzaine, on filtre selon la parité de la semaine ;
- on s'arrête au nombre de livraisons demandé ; le champ `manquantes` signale si la saison
  est trop courte ;
- en fréquence mensuelle, on garde le rang de semaine demandé dans le mois ;
- un report explicite (`decalages`) remplace la date d'origine par la date de report.

Les jours fériés français viennent de `date-holidays`, avec le Vendredi saint et le
26 décembre pour l'Alsace-Moselle.

## Sécurité et fiabilité

- **CSRF** : toute écriture envoie le jeton `X-CSRF-Token` (ajouté automatiquement par
  l'interface). Le jeton vient de `GET /api/v1/auth/csrf`.
- **Isolation des jardins** : chaque requête ouvre une transaction et fixe `app.jardin_id`
  pour que PostgreSQL (RLS) ne montre que les données du bon jardin.
- **Verrous SQL** : `FOR UPDATE` avant de compter les places d'un dépôt, générer un
  calendrier ou réordonner les arrêts d'une tournée.
- **Mots de passe des dépôts réservés** : hachés avec argon2, jamais renvoyés par l'API.
- **Validation** : schémas Zod partagés et erreurs au format
  `{ erreur: { code, message, details? } }`.

## Tester le parcours complet

```bash
npm run setup
npm run dev
```

Puis, en tant que direction (ouvert par défaut) :

1. Réglages : créer une saison 2027 et une semaine fermée.
2. Adhérents : créer un adhérent et son adhésion.
3. Dépôts : créer un dépôt. Tournées : créer une tournée et ordonner les arrêts.
4. Abonnements : créer un panier puis un abonnement avec 25 livraisons.
5. Calendrier : générer les livraisons, déplacer une date, télécharger les PDF.

Le test `apps/api/tests/demo-metier.test.ts` rejoue ce parcours automatiquement sur la
base de test. Les tests `moteur-calendrier.test.ts` et `reglages.test.ts` couvrent aussi
les fermetures en période, les reports et la fréquence mensuelle.
