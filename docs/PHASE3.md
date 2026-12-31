# Phase 3 — espace adhérent

Cette phase ajoute l'inscription en ligne, l'espace personnel de l'adhérent, les
notifications par e-mail et l'export iCal.

## Ce qui est prêt côté API

| Besoin                      | Routes                                                                            | Accès                     |
| --------------------------- | --------------------------------------------------------------------------------- | ------------------------- |
| Offre et places restantes   | `GET /api/v1/inscription/offre`, `GET /inscription/places`                        | public                    |
| Inscription en ligne        | `POST /api/v1/inscription`                                                        | public (jeton CSRF)       |
| Tableau de bord             | `GET /api/v1/moi`                                                                 | adhérent connecté         |
| Livraisons et absences      | `GET /moi/livraisons`, `POST` et `DELETE /moi/livraisons/:id/absence`             | adhérent connecté         |
| Changement de dépôt         | `GET /moi/abonnements/:id/depots`, `PUT /moi/abonnements/:id/depot`               | adhérent connecté         |
| Préférences et données RGPD | `PATCH /moi/preferences`, `GET /moi/donnees`                                      | adhérent connecté         |
| Calendrier iCal             | `GET /moi/calendrier`, `POST /moi/calendrier/renouveler`, `GET /ical/<jeton>.ics` | adhérent puis lien secret |
| E-mails                     | table `notifications`, file BullMQ, `npm run travailleur`                         | interne                   |

## Ce qui reste à faire côté interface

Les écrans sont encore des placeholders :

- formulaire d'inscription en ligne (`/adherent`) ;
- espace adhérent (`/adherent`), panier (`/panier`), livraisons (`/calendrier`),
  factures (`/factures`) ;
- application livreur (`/tournee`) ;
- accueil de gestion, règlements et documentation API.

Ils doivent rester utilisables sans écran de connexion bloquant dans les rendus 15 à 17.

## Règles à connaître

- **Inscription** : une seule transaction crée le compte, la fiche, l'adhésion,
  l'abonnement et le calendrier, du premier jour encore préparable jusqu'à la fin de la
  saison. La tournée est celle du dépôt choisi.
- **Places** : le dépôt est verrouillé (`FOR UPDATE`) avant de compter les abonnements
  actifs. Deux inscriptions sur la dernière place passent l'une après l'autre ; la
  seconde reçoit une erreur `409 depot_complet`.
- **Dépôts** : un dépôt professionnel n'est jamais proposé au public. Un dépôt réservé
  demande son mot de passe, vérifié avec argon2.
- **Délai de prévenance** : impossible de signaler une absence ou changer de dépôt à moins
  de deux jours de la livraison (date de Paris).
- **Absence annoncée** : statut `absence_signalee`. Le panier disparaît de la feuille de
  route et du flux iCal ; l'adhérent peut annuler dans le même délai.
- **Changement de dépôt** : seulement vers un dépôt livré le même jour, pour garder les
  dates déjà prévues. Sinon erreur `409 jour_different`.

## E-mails

1. L'action métier écrit l'e-mail dans la table `notifications`.
2. L'API ajoute une tâche dans la file BullMQ (Redis).
3. Le travailleur l'envoie par SMTP, avec jusqu'à 6 essais, puis note `envoyee` ou `echec`.
4. Si Redis est arrêté, l'e-mail reste `en_attente` et le travailleur le reprend plus tard.

Un e-mail n'est donc jamais envoyé pour une action annulée, et n'est pas perdu si Redis
tombe. En développement, tout arrive dans Mailpit : http://localhost:8025.

## RGPD

- Consentements séparés pour les e-mails d'information et les SMS, avec leur date.
- Les e-mails de service (bienvenue, absence, changement de dépôt) font partie du contrat.
- `GET /moi/donnees` renvoie toutes les données de l'adhérent en JSON.
- Le lien iCal ne contient que les dates et le dépôt ; il est propre à un jardin et peut
  être renouvelé (l'ancien lien est alors désactivé).

## Lancer en local

```bash
npm run setup
npm run dev
npm run travailleur --workspace @cocagne/api   # optionnel : envoi réel des e-mails
```

Compte de démonstration : `adherent@thaon.test`, relié à une fiche avec 25 livraisons.

## Tests

- `tests/espace-adherent.test.ts` : inscription, places, dépôts réservés, droits,
  absences, délai de prévenance, changement de dépôt, consentements, export et iCal,
  y compris l'isolation entre jardins.
- `tests/mails-ical.test.ts` : format iCalendar, envoi unique malgré les relances,
  passage en échec et isolation des notifications.
