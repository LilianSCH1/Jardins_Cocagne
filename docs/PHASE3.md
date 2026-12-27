# Phase 3 — espace adhérent (API)

## Périmètre livré

| Module                    | API                                                                               | Accès                      |
| ------------------------- | --------------------------------------------------------------------------------- | -------------------------- |
| Offre et places restantes | `GET /api/v1/inscription/offre`, `GET /inscription/places?saisonId=`              | Public                     |
| Inscription en ligne      | `POST /api/v1/inscription`                                                        | Public (jeton CSRF)        |
| Tableau de bord           | `GET /api/v1/moi`                                                                 | Adhérent connecté          |
| Livraisons et absences    | `GET /moi/livraisons`, `POST` et `DELETE /moi/livraisons/:id/absence`             | Adhérent connecté          |
| Changement de dépôt       | `GET /moi/abonnements/:id/depots`, `PUT /moi/abonnements/:id/depot`               | Adhérent connecté          |
| Consentements RGPD        | `PATCH /moi/preferences`                                                          | Adhérent connecté          |
| Export des données        | `GET /moi/donnees`                                                                | Adhérent connecté          |
| Calendrier iCal           | `GET /moi/calendrier`, `POST /moi/calendrier/renouveler`, `GET /ical/<jeton>.ics` | Adhérent, puis lien secret |
| E-mails                   | Table `notifications`, file BullMQ, `npm run travailleur`                         | Interne                    |

Les écrans (formulaire d'inscription, « Mon espace ») sont à la charge du front.
Ils doivent rester utilisables sans écran de connexion bloquant dans les rendus 15 à 17.

## Règles métier

- **Inscription** : une transaction crée le compte, la fiche, l'adhésion, l'abonnement
  et toutes les livraisons, du premier jour encore préparable à la fin de la saison.
  La tournée est celle qui dessert le dépôt choisi.
- **Places** : la ligne du dépôt est verrouillée (`FOR UPDATE`) avant de compter les
  abonnements actifs de la saison. Deux inscriptions sur la dernière place passent
  l'une après l'autre, et la seconde reçoit `409 depot_complet`.
- **Dépôts** : un dépôt professionnel n'est jamais proposé. Un dépôt réservé exige son
  mot de passe, vérifié avec argon2.
- **Prévenance** : une absence ou un changement de dépôt n'est plus accepté à moins
  de deux jours de la livraison (`DELAI_PREVENANCE_JOURS`, date de Paris).
- **Absence annoncée** : statut `absence_signalee`. Le panier disparaît de la feuille
  de route et du flux iCal. L'adhérent peut annuler l'absence dans le même délai.
- **Changement de dépôt** : seulement vers un dépôt livré le même jour, pour que les
  dates déjà prévues restent valables. Sinon, `409 jour_different`.

## E-mails

1. L'action métier écrit l'e-mail dans `notifications`, dans sa propre transaction.
2. Après validation, l'API dépose la référence dans la file BullMQ (Redis).
3. Le travailleur l'envoie par SMTP, avec 6 essais espacés de 30 s à 8 min, puis
   enregistre `envoyee` ou `echec`.
4. Si Redis est arrêté, l'e-mail reste `en_attente`. Le travailleur le reprend au
   démarrage puis toutes les 5 minutes.

Un e-mail n'est donc jamais annoncé pour une action annulée, ni perdu si Redis tombe.
En développement, Mailpit reçoit tout : http://localhost:8025.

## RGPD

- Consentements séparés pour les e-mails d'information et les SMS, avec leur date
  (`consentementLe`). Les e-mails liés au service (bienvenue, absence, dépôt) sont
  envoyés sans consentement : ils font partie du contrat.
- `GET /moi/donnees` renvoie toutes les données de l'adhérent en JSON (droits
  d'accès et de portabilité).
- Le lien iCal ne donne que les dates et le dépôt. Il est propre à un jardin (RLS)
  et le renouveler désactive aussitôt l'ancien.

## Lancer en local

```bash
docker compose up -d base cache courrier
npm run db:migrer --workspace @cocagne/api
npm run seed --workspace @cocagne/api
npm run dev:api                                  # API sur :3000
npm run travailleur --workspace @cocagne/api     # envoi des e-mails
```

Compte de démonstration : `adherent@thaon.test`, relié à une fiche avec 25 livraisons.

## Tests

- `tests/espace-adherent.test.ts` : inscription, places, dépôts réservés et
  professionnels, droits, absences, délai de prévenance, changement de dépôt,
  consentements, export et iCal (y compris l'isolation entre jardins).
- `tests/mails-ical.test.ts` : format iCalendar (échappement, lignes de 75 octets),
  envoi unique malgré les relances, passage en échec, isolation des notifications.
