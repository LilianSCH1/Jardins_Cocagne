# Modélisation définitive : modèle Entité/Association

Plateforme de gestion des Jardins de Cocagne  
Lilian Schmitt & Axel Lalaut. BUT3 Informatique, SAÉ 5. Année universitaire 2026–2027  
26 novembre 2026

---

## 1. Objet et méthode

Ce document présente le modèle conceptuel de la plateforme des Jardins de Cocagne. Il contient les trois éléments demandés :

1. Un texte de modélisation qui décrit la réalité à retenir.
2. Une analyse grammaticale qui transforme ce texte en modèle Entité/Association et lève les ambiguïtés.
3. Les relations et cardinalités qui découlent du modèle.

La méthode est l'analyse grammaticale : les noms deviennent des entités ou des attributs, les verbes deviennent des associations, et les cardinalités sont déduites en demandant « combien de B pour un A ? combien de A pour un B ? ». Un nom est une entité s'il a un identifiant et participe à plusieurs relations. Sinon, c'est un attribut.

Notation. `(0,1)` = zéro ou un. `(1,1)` = exactement un. `(0,n)` = zéro ou plusieurs. `(1,n)` = un ou plusieurs. La cardinalité à côté d'une entité indique le nombre d'occurrences de l'association pour une occurrence de cette entité.

---

## 2. Texte de modélisation

B1. Le cadre multi-jardin. Le Réseau Cocagne regroupe plusieurs jardins. La plateforme est une seule application et une seule base de données. Chaque jardin est une structure autonome. Toutes les données métier appartiennent à un seul jardin. Un jardin possède un nom, une adresse, un SIRET, un IBAN, un BIC, un numéro ICS et un indicateur de TVA. Le jardin est le cadre d'isolation : aucune donnée d'un jardin ne peut être lue par un autre.

B2. Les saisons et les fermetures. Un jardin possède une ou plusieurs saisons. Une saison possède un nom, une date de début et une date de fin. Le jardin définit des fermetures : jours fériés, semaines de fermeture ou fermetures exceptionnelles. Une fermeture possède une date de début, une date de fin, un type et un motif. Une fermeture est définie au niveau du jardin. La saison sert de filtre temporel.

B3. Les clients. Un client est une personne physique ou morale qui achète au jardin. Le cahier des charges réserve le mot « adhérent » à l'adhésion à l'association : le modèle utilise donc CLIENT pour l'acheteur. Un client possède un nom, un prénom, une adresse, un téléphone, un mail, une catégorie de client et éventuellement un compte utilisateur. Un client peut être dispensé d'adhésion, accepter ou refuser les mails et les SMS, et être un soutien (adhésion sans panier).

B4. Les adhésions. Une adhésion est le contrat par lequel un client adhère à l'association pour une saison. Elle possède un type d'adhésion, une date de début, une date de fin, un montant, une date de paiement et un statut. Un client possède au plus une adhésion par saison. L'adhésion est distincte de l'abonnement panier : on peut adhérer sans acheter de panier, et un professionnel peut être dispensé d'adhésion.

B5. Les produits. Un produit est une unité vendue par le jardin. Il possède un nom, une unité, un prix, une marge et un type (élémentaire, lot ou non alimentaire). Un panier est un produit de type lot. Un lot est composé de plusieurs produits élémentaires, avec une quantité par composant. Le prix public est le prix par défaut. Un tarif par catégorie de client peut le remplacer.

B6. Les dépôts. Un dépôt est un lieu où les clients retirent leurs paniers. Il possède un nom, une adresse, un téléphone, une capacité d'accueil, une catégorie (ouvert, réservé ou professionnel) et éventuellement un référent, un mot de passe et une catégorie de client liée. La capacité est le nombre maximum d'abonnements actifs. Le statut « complet » est calculé, pas stocké. Les jours de livraison d'un dépôt ne sont pas un attribut : ils découlent des tournées qui le desservent.

B7. Les tournées. Une tournée est une succession ordonnée de dépôts livrés le même jour. Elle possède un nom, un jour de préparation, un jour de livraison et une couleur. Une tournée dessert un ou plusieurs dépôts. Un dépôt peut être desservi par plusieurs tournées. L'association DESSERVIR porte l'ordre de passage du dépôt dans la tournée.

B8. Les abonnements. Un abonnement est un contrat de vente d'un produit, livré régulièrement à un client. Il possède un client, un produit, une saison, un dépôt et une tournée par défaut, une fréquence (hebdomadaire, quinzaine ou mensuelle), une date de début, une date de fin, un nombre de livraisons et un statut. Un client peut avoir plusieurs abonnements en même temps, sans limite. Le dépôt et la tournée de l'abonnement sont des valeurs par défaut.

B9. Les livraisons, absences et reports. Une livraison est la réalisation d'un abonnement à une date. Elle possède un abonnement, une date, un dépôt, une tournée et un statut (prévue, livrée, absence, reportée, annulée). Un abonnement génère une ou plusieurs livraisons. Le calendrier est l'ensemble des livraisons d'un abonnement : c'est une vue calculée, pas une entité. Une absence est un statut. Un report déplace la date et conserve la date initiale.

B10. Les utilisateurs et les rôles. Un utilisateur est un compte de connexion. Il possède un jardin, un rôle, un mail unique dans le jardin, un nom, un prénom et un mot de passe haché. Un utilisateur a un seul rôle : direction, salarié, bénévole, livreur ou adhérent. Un utilisateur peut être rattaché à un client. Un client peut avoir au plus un compte.

B11. Les modules optionnels. Le socle peut être complété par des modules optionnels : factures et règlements, mandat SEPA et prélèvement, tarifs par catégorie, composition des paniers. Ces modules ajoutent des entités reliées au client, à l'abonnement et au produit. Les modules carte, itinéraire, application livreur, API REST, SMS et météo n'ajoutent pas d'entité : ils utilisent les dépôts, les tournées et les livraisons existants.

---

## 3. Analyse grammaticale

### 3.1 Tableau d'analyse

| N°  | Analyse (paragraphe, sujet → verbe → complément) | Entité / association | Cardinalités                                                     | Décision                                    |
| :-- | :----------------------------------------------- | :------------------- | :--------------------------------------------------------------- | :------------------------------------------ |
| 1   | B1 : Donnée → appartient à → Jardin              | Cadre JARDIN         | JARDIN (1,1) / (0,n) chaque entité                               | `jardin_id` sur toutes les entités.         |
| 2   | B2 : Jardin → possède → Saison                   | POSSÉDER             | JARDIN (1,1) / (0,n) SAISON                                      | Une saison appartient à un jardin.          |
| 3   | B2 : Jardin → définit → Fermeture                | DÉFINIR              | JARDIN (1,1) / (0,n) FERMETURE                                   | Fermeture au niveau du jardin.              |
| 4   | B3 : Client → est → type                         | Attribut `type`      | Aucune                                                           | Physique/morale = attribut, pas d'héritage. |
| 5   | B3 : Client → possède → Catégorie                | CLASSER              | CATEGORIE_CLIENT (0,n) / (0,1) CLIENT                            | Un client a au plus une catégorie.          |
| 6   | B3 : Client → avoir → Utilisateur                | RATTACHER            | UTILISATEUR (0,1) / (0,1) CLIENT                                 | Compte facultatif.                          |
| 7   | B3 : Client → adhère → Adhésion                  | SOUSCRIRE            | CLIENT (0,n) / (1,1) ADHESION                                    | Plusieurs adhésions dans le temps.          |
| 8   | B4 : Adhésion → valide → Saison                  | VALIDER              | SAISON (0,n) / (1,1) ADHESION                                    | Une adhésion par saison.                    |
| 9   | B4 : Adhésion → choisit → Type                   | CHOISIR              | TYPE_ADHESION (0,n) / (1,1) ADHESION                             | Un type par adhésion.                       |
| 10  | B4 : Client → possède → Adhésion                 | Unicité              | Aucune                                                           | `UNIQUE (client, saison)`.                  |
| 11  | B2 : Jardin → propose → Type                     | PROPOSER             | JARDIN (1,1) / (0,n) TYPE_ADHESION                               | Un type appartient à un jardin.             |
| 12  | B2 : Jardin → définit → Catégorie                | PARAMÉTRER           | JARDIN (1,1) / (0,n) CATEGORIE_CLIENT                            | Une catégorie appartient à un jardin.       |
| 13  | B5 : Jardin → vend → Produit                     | VENDRE               | JARDIN (1,1) / (0,n) PRODUIT                                     | Un produit appartient à un jardin.          |
| 14  | B5 : Produit → compose → Produit                 | COMPOSER             | PRODUIT (0,n) / (0,n) PRODUIT                                    | Extension : `quantite`.                     |
| 15  | B6 : Jardin → accueille → Dépôt                  | ACCUEILLIR           | JARDIN (1,1) / (0,n) DEPOT                                       | Un dépôt appartient à un jardin.            |
| 16  | B6 : Dépôt → est lié à → Catégorie               | RATTACHER            | CATEGORIE_CLIENT (0,n) / (0,1) DEPOT                             | Dépôt professionnel uniquement.             |
| 17  | B6 : Dépôt → est complet → Abonnements           | Calculé              | Aucune                                                           | `complet` est dérivé, pas stocké.           |
| 18  | B7 : Jardin → organise → Tournée                 | ORGANISER            | JARDIN (1,1) / (0,n) TOURNEE                                     | Une tournée appartient à un jardin.         |
| 19  | B7 : Tournée → dessert → Dépôt                   | DESSERVIR            | TOURNEE (1,n) / (0,n) DEPOT                                      | `ordre` sur l'association.                  |
| 20  | B8 : Client → souscrit → Abonnement              | SOUSCRIRE            | CLIENT (0,n) / (1,1) ABONNEMENT                                  | Plusieurs abonnements possibles.            |
| 21  | B8 : Abonnement → porte sur → Produit            | PORTER_SUR           | PRODUIT (0,n) / (1,1) ABONNEMENT                                 | Un abonnement = un produit.                 |
| 22  | B8 : Abonnement → couvre → Saison                | COUVRIR              | SAISON (0,n) / (1,1) ABONNEMENT                                  | Un abonnement = une saison.                 |
| 23  | B8 : Abonnement → a → Dépôt, Tournée             | DÉFAUT               | DEPOT (0,n) / (1,1) ABONNEMENT. TOURNEE (0,n) / (1,1) ABONNEMENT | Valeurs par défaut.                         |
| 24  | B9 : Abonnement → génère → Livraison             | GÉNÉRER              | ABONNEMENT (1,n) / (1,1) LIVRAISON                               | Une livraison = un abonnement.              |
| 25  | B9 : Livraison → garde → Dépôt, Tournée          | SNAPSHOT             | DEPOT (0,n) / (1,1) LIVRAISON. TOURNEE (0,n) / (1,1) LIVRAISON   | Copie sur la livraison.                     |
| 26  | B9 : Calendrier → est → Livraisons               | Vue                  | Aucune                                                           | Pas d'entité CALENDRIER.                    |
| 27  | B9 : Absence → est → statut                      | Attribut             | Aucune                                                           | `statut = absence`.                         |
| 28  | B10 : Jardin → emploie → Utilisateur             | EMPLOYER             | JARDIN (1,1) / (0,n) UTILISATEUR                                 | Un utilisateur = un jardin.                 |
| 29  | B10 : Utilisateur → possède → Rôle               | ATTRIBUER            | ROLE (0,n) / (1,1) UTILISATEUR                                   | Un rôle par utilisateur.                    |
| 30  | B11 : Facture → concerne → Client                | RECEVOIR             | CLIENT (0,n) / (1,1) FACTURE                                     | Module optionnel.                           |

### 3.2 Amendements du texte

| N°  | Ambiguïté                                                                            | Décision                                                                                 | Justification                                                         |
| :-- | :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| 1   | « Adhérent » désigne tantôt l'acheteur, tantôt le membre de l'association.           | CLIENT = acheteur. ADHESION = adhésion. La table physique reste `adherents`.             | Le cahier des charges réserve « adhérent » à l'adhésion.              |
| 2   | « Adhésion à l'abonnement » et « adhésion à l'association » sont confondues.         | ADHESION et ABONNEMENT sont deux entités.                                                | Deux contrats distincts, avec des durées et des montants différents.  |
| 3   | L'identifiant de tournée et le n° d'ordre figurent sur la fiche du dépôt.            | Ils appartiennent à l'association DESSERVIR.                                             | Un dépôt peut être dans deux tournées, avec deux ordres différents.   |
| 4   | Les jours de livraison et le statut « complet » pourraient être des attributs.       | Jours dérivés des tournées. `capacite` stockée, `complet` calculé.                       | Évite les incohérences après un changement d'abonnement.              |
| 5   | L'absence et le report pourraient être des entités.                                  | Statut sur la livraison + `motif` + `dateInitiale`.                                      | Plus simple, suffisant, déjà utilisé par le code.                     |
| 6   | Le calendrier est présenté comme un objet.                                           | Vue calculée sur les livraisons.                                                         | Le calendrier n'a pas d'identifiant propre.                           |
| 7   | Un client peut avoir plusieurs abonnements, sans limite.                             | Pas d'unicité (client, saison, produit).                                                 | Le schéma Prisma actuel est trop strict.                              |
| 8   | La tournée de l'abonnement est nullable. La livraison lit le dépôt sur l'abonnement. | Tournée obligatoire. `depotId` et `tourneeId` copiés sur la livraison.                   | Le calendrier a besoin de la tournée. L'historique doit rester exact. |
| 9   | Le mot de passe est sur le client. Les rôles sont une énumération.                   | Mot de passe sur UTILISATEUR. Lien client-compte facultatif. Rôle en attribut ou entité. | Un professionnel peut ne pas avoir de compte. Le rôle peut évoluer.   |
| 10  | Les modules optionnels et la vente au détail sont mélangés au socle.                 | Modules optionnels hors socle. Vente au détail hors périmètre.                           | Le socle reste simple et les extensions s'ajoutent sans le casser.    |

---

## 4. Modèle E/A

Les deux figures ci-dessous couvrent le socle. Les modules optionnels sont décrits dans le tableau de la section 5.3.

### 4.1 Acteurs, clients et adhésions

![Acteurs, clients et adhésions. Les cardinalités se lisent de gauche à droite : JARDIN (1,1), verbe, (0,n) entité.](assets/modele-ea/02-clients-adhesions.png)

- Un jardin emploie zéro ou plusieurs utilisateurs. Un utilisateur appartient à un seul jardin.
- Un rôle peut être attribué à zéro ou plusieurs utilisateurs. Un utilisateur a un seul rôle.
- Un utilisateur peut être rattaché à zéro ou un client. Un client peut avoir zéro ou un compte.
- Une catégorie peut classer zéro ou plusieurs clients. Un client a zéro ou une catégorie.
- Un client peut avoir zéro ou plusieurs adhésions. Une adhésion a un seul client, une seule saison et un seul type.
- Un jardin possède zéro ou plusieurs saisons, fermetures, catégories et types d'adhésion.

### 4.2 Produits, abonnements, dépôts et livraisons

![Produits, abonnements, dépôts, tournées et livraisons. L'association DESSERVIR porte l'ordre de passage.](assets/modele-ea/03-produits-logistique.png)

- Un client peut souscrire zéro ou plusieurs abonnements. Un abonnement a un seul client.
- Un produit peut être vendu dans zéro ou plusieurs abonnements. Un abonnement porte sur un seul produit.
- Une saison peut couvrir zéro ou plusieurs abonnements. Un abonnement est lié à une seule saison.
- Un abonnement a un dépôt et une tournée par défaut. Il génère une ou plusieurs livraisons.
- Une livraison a lieu dans un seul dépôt et sur une seule tournée. Ces valeurs sont copiées pour l'historique.
- Une tournée dessert un ou plusieurs dépôts. Un dépôt peut être desservi par plusieurs tournées. L'ordre de passage est porté par DESSERVIR.

---

## 5. Relations et cardinalités

### 5.1 Relations du socle

| Code | Association     | Entité 1               | Entité 2               | Règle                                             |
| :--- | :-------------- | :--------------------- | :--------------------- | :------------------------------------------------ |
| R01  | EMPLOYER        | JARDIN (1,1)           | UTILISATEUR (0,n)      | Un utilisateur appartient à un seul jardin.       |
| R02  | ATTRIBUER       | ROLE (0,n)             | UTILISATEUR (1,1)      | Un utilisateur a un seul rôle.                    |
| R03  | RATTACHER       | UTILISATEUR (0,1)      | CLIENT (0,1)           | Compte facultatif. Un client a au plus un compte. |
| R04  | ENREGISTRER     | JARDIN (1,1)           | CLIENT (0,n)           | Un client appartient à un seul jardin.            |
| R05  | CLASSER         | CATEGORIE_CLIENT (0,n) | CLIENT (0,1)           | Un client a au plus une catégorie.                |
| R06  | PARAMÉTRER      | JARDIN (1,1)           | CATEGORIE_CLIENT (0,n) | Une catégorie appartient à un jardin.             |
| R07  | POSSÉDER        | JARDIN (1,1)           | SAISON (0,n)           | Une saison appartient à un jardin.                |
| R08  | DÉFINIR         | JARDIN (1,1)           | FERMETURE (0,n)        | Une fermeture appartient à un jardin.             |
| R09  | PROPOSER        | JARDIN (1,1)           | TYPE_ADHESION (0,n)    | Un type appartient à un jardin.                   |
| R10  | SOUSCRIRE       | CLIENT (0,n)           | ADHESION (1,1)         | Une adhésion appartient à un client.              |
| R11  | VALIDER         | SAISON (0,n)           | ADHESION (1,1)         | Une adhésion est liée à une saison.               |
| R12  | CHOISIR         | TYPE_ADHESION (0,n)    | ADHESION (1,1)         | Une adhésion a un type.                           |
| R13  | VENDRE          | JARDIN (1,1)           | PRODUIT (0,n)          | Un produit appartient à un jardin.                |
| R14  | SOUSCRIRE       | CLIENT (0,n)           | ABONNEMENT (1,1)       | Un abonnement appartient à un client.             |
| R15  | PORTER_SUR      | PRODUIT (0,n)          | ABONNEMENT (1,1)       | Un abonnement concerne un produit.                |
| R16  | COUVRIR         | SAISON (0,n)           | ABONNEMENT (1,1)       | Un abonnement est lié à une saison.               |
| R17  | DEPOT_DEFAUT    | DEPOT (0,n)            | ABONNEMENT (1,1)       | Dépôt par défaut.                                 |
| R18  | TOURNEE_DEFAUT  | TOURNEE (0,n)          | ABONNEMENT (1,1)       | Tournée par défaut, requise pour le calendrier.   |
| R19  | ACCUEILLIR      | JARDIN (1,1)           | DEPOT (0,n)            | Un dépôt appartient à un jardin.                  |
| R20  | RATTACHER       | CATEGORIE_CLIENT (0,n) | DEPOT (0,1)            | Dépôt professionnel lié à une catégorie.          |
| R21  | ORGANISER       | JARDIN (1,1)           | TOURNEE (0,n)          | Une tournée appartient à un jardin.               |
| R22  | DESSERVIR       | TOURNEE (1,n)          | DEPOT (0,n)            | Ordre de passage, unique par tournée.             |
| R23  | GÉNÉRER         | ABONNEMENT (1,n)       | LIVRAISON (1,1)        | Une livraison appartient à un abonnement.         |
| R24  | ETRE_LIVRE_DANS | DEPOT (0,n)            | LIVRAISON (1,1)        | Dépôt réel de la livraison.                       |
| R25  | ETRE_LIVRE_PAR  | TOURNEE (0,n)          | LIVRAISON (1,1)        | Tournée réelle de la livraison.                   |

### 5.2 Contraintes principales

- `UNIQUE (jardin, client, saison)` sur ADHESION : une adhésion par client et par saison.
- `UNIQUE (jardin, email)` sur UTILISATEUR : un mail unique dans un jardin.
- `UNIQUE (tournee, ordre)` sur DESSERVIR : un ordre de passage unique par tournée.
- `UNIQUE (abonnement, date)` sur LIVRAISON : une livraison par abonnement et par date.
- `capacite >= 0`. Le statut complet est calculé à partir des abonnements actifs.
- `dateDebut <= dateFin` sur SAISON et FERMETURE. `debut <= fin` sur ABONNEMENT.
- `parite` requis si la fréquence est quinzaine. `semaineDuMois` requis si elle est mensuelle.
- Un seul mandat SEPA actif par client (module optionnel).

### 5.3 Modules optionnels

| Module                                          | Entités ou associations ajoutées | Reliées à                 |
| :---------------------------------------------- | :------------------------------- | :------------------------ |
| Règlements et factures                          | FACTURE, REGLEMENT               | CLIENT, ABONNEMENT        |
| Prélèvement SEPA                                | MANDAT_SEPA, PRELEVEMENT         | CLIENT, FACTURE           |
| Tarifs par catégorie                            | TARIF (association)              | PRODUIT, CATEGORIE_CLIENT |
| Composition des paniers                         | COMPOSER (association)           | PRODUIT                   |
| Carte, itinéraire, app livreur, API, SMS, météo | Aucune entité                    | DEPOT, TOURNEE, LIVRAISON |

---

## 6. Dictionnaire minimal

| Entité           | Identifiant | Attributs principaux                                                            | Relations principales                                                   |
| :--------------- | :---------- | :------------------------------------------------------------------------------ | :---------------------------------------------------------------------- |
| JARDIN           | `id`        | nom, adresse, SIRET, IBAN/BIC/ICS, TVA, période d'adhésion                      | 0..n utilisateurs, clients, saisons, produits, dépôts, tournées         |
| ROLE             | `id`        | nom                                                                             | 0..n utilisateurs                                                       |
| UTILISATEUR      | `id`        | mail, nom, prénom, mot de passe, rôle                                           | 1 jardin, 0..1 client                                                   |
| CLIENT           | `id`        | type, nom, prénom, adresse, téléphone, mail, catégorie, dispense, consentements | 1 jardin, 0..1 catégorie, 0..1 compte, 0..n adhésions, 0..n abonnements |
| CATEGORIE_CLIENT | `id`        | nom                                                                             | 1 jardin, 0..n clients, 0..n dépôts professionnels                      |
| SAISON           | `id`        | nom, début, fin                                                                 | 1 jardin, 0..n adhésions, 0..n abonnements                              |
| FERMETURE        | `id`        | dateDébut, dateFin, type, motif                                                 | 1 jardin                                                                |
| TYPE_ADHESION    | `id`        | nom, montant                                                                    | 1 jardin, 0..n adhésions                                                |
| ADHESION         | `id`        | dates, montant, paiement, statut                                                | 1 client, 1 saison, 1 type                                              |
| PRODUIT          | `id`        | nom, unité, prix, marge, type                                                   | 1 jardin, 0..n abonnements, 0..n compositions                           |
| ABONNEMENT       | `id`        | fréquence, dates, nombre de livraisons, statut                                  | 1 client, 1 produit, 1 saison, 1 dépôt, 1 tournée, 1..n livraisons      |
| DEPOT            | `id`        | nom, adresse, téléphone, capacité, catégorie, mot de passe                      | 1 jardin, 0..n tournées, 0..n abonnements, 0..n livraisons              |
| TOURNEE          | `id`        | nom, jour de préparation, jour de livraison, couleur                            | 1 jardin, 1..n dépôts, 0..n abonnements, 0..n livraisons                |
| LIVRAISON        | `id`        | date, statut, motif, dateInitiale                                               | 1 abonnement, 1 dépôt, 1 tournée                                        |

---

## 7. Ce qu'il faut retenir

1. JARDIN est le cadre d'isolation : toutes les données métier portent `jardin_id`.
2. CLIENT = acheteur. Adhérent = membre de l'association. La table physique reste `adherents`.
3. ADHESION (association) et ABONNEMENT (panier) sont deux contrats distincts.
4. Un client peut avoir plusieurs abonnements, y compris sur le même produit.
5. Le dépôt et la tournée de l'abonnement sont des valeurs par défaut. La livraison garde les valeurs réelles.
6. Le calendrier est une vue calculée sur les livraisons. L'absence est un statut.
7. La capacité d'un dépôt est stockée. Le statut complet est calculé.
8. Un dépôt peut être dans plusieurs tournées : l'ordre de passage appartient à DESSERVIR.
9. Les modules optionnels (factures, SEPA, tarifs, composition) s'ajoutent sans casser le socle.

---

## Sources

- Cahier des charges : `https://tpinfo.neotechweb.net/cours/sae-5/specifications/`
- Proposition technique (PDF du rendu 3)
- Feuille de route de développement (Markdown)
- Schéma Prisma : `apps/api/prisma/schema.prisma`
- Diagrammes : `docs/assets/modele-ea/`
