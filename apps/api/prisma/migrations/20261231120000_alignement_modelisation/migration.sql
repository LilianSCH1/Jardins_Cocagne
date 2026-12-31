-- Alignement du schéma sur la modélisation définitive
-- (rendus/Modelisation-definitive-Schmitt-Lalaut.pdf).
--
-- 1. Rôles et permissions en tables (R02 ATTRIBUER, R26 ACCORDER) + migration
--    des valeurs de l'enum Role avant suppression de la colonne `utilisateurs.role`.
-- 2. Fermetures (période date_debut / date_fin + type) et table `decalages_fermetures`
--    (R27 DÉCALER) isolée par RLS.
-- 3. Attributs complets de `jardins`, `adherents` (CLIENT), `adhesions`, `produits`
--    et `depots` (+ lien R20 `categorie_client_id`).
-- 4. `abonnements` : suppression de l'unicité sur le produit (§3.2 n°7), `tournee_id`
--    obligatoire (§3.2 n°8), fréquence `mensuelle` + `semaine_du_mois`.
-- 5. `livraisons` : snapshot `depot_id` + `tournee_id` (R24, R25), `date_initiale`,
--    `motif`, statut `annulee`.

-- ---------------------------------------------------------------------------
-- 1. Nouveaux enums et nouvelles valeurs
-- ---------------------------------------------------------------------------
CREATE TYPE "TypeFermeture" AS ENUM ('ferie', 'fermeture', 'exceptionnelle');
CREATE TYPE "TypeClient" AS ENUM ('physique', 'morale');
CREATE TYPE "StatutAdhesion" AS ENUM ('en_attente', 'active', 'expiree', 'annulee');
CREATE TYPE "TypeProduit" AS ENUM ('elementaire', 'lot', 'non_alimentaire');

ALTER TYPE "Frequence" ADD VALUE IF NOT EXISTS 'mensuelle';
ALTER TYPE "StatutLivraison" ADD VALUE IF NOT EXISTS 'annulee';

-- ---------------------------------------------------------------------------
-- 2. Tables ROLE, PERMISSION, role_permissions, utilisateur_roles
-- ---------------------------------------------------------------------------
CREATE TABLE "roles" (
  "id" UUID NOT NULL,
  "nom" VARCHAR(40) NOT NULL,
  CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "roles_nom_key" ON "roles"("nom");

CREATE TABLE "permissions" (
  "id" UUID NOT NULL,
  "code" VARCHAR(80) NOT NULL,
  "libelle" TEXT NOT NULL,
  CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

CREATE TABLE "role_permissions" (
  "role_id" UUID NOT NULL,
  "permission_id" UUID NOT NULL,
  CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id", "permission_id"),
  CONSTRAINT "role_permissions_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "role_permissions_permission_id_fkey"
    FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "utilisateur_roles" (
  "jardin_id" UUID NOT NULL,
  "utilisateur_id" UUID NOT NULL,
  "role_id" UUID NOT NULL,
  CONSTRAINT "utilisateur_roles_pkey" PRIMARY KEY ("utilisateur_id", "role_id"),
  CONSTRAINT "utilisateur_roles_jardin_id_fkey"
    FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "utilisateur_roles_jardin_id_utilisateur_id_fkey"
    FOREIGN KEY ("jardin_id", "utilisateur_id") REFERENCES "utilisateurs"("jardin_id", "id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "utilisateur_roles_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "utilisateur_roles_jardin_id_utilisateur_id_idx"
  ON "utilisateur_roles"("jardin_id", "utilisateur_id");

-- Rôles de référence (identifiants déterministes pour rester idempotents).
INSERT INTO "roles" ("id", "nom") VALUES
  ('00000000-0000-4000-8000-000000000001', 'direction'),
  ('00000000-0000-4000-8000-000000000002', 'salarie'),
  ('00000000-0000-4000-8000-000000000003', 'benevole'),
  ('00000000-0000-4000-8000-000000000004', 'livreur'),
  ('00000000-0000-4000-8000-000000000005', 'adherent');

-- Permissions fines de base.
INSERT INTO "permissions" ("id", "code", "libelle") VALUES
  ('00000000-0000-4000-9000-000000000001', 'jardin:gerer', 'Modifier les réglages du jardin et des saisons'),
  ('00000000-0000-4000-9000-000000000002', 'clients:gerer', 'Consulter et modifier les clients et adhésions'),
  ('00000000-0000-4000-9000-000000000003', 'abonnements:gerer', 'Gérer les produits et abonnements'),
  ('00000000-0000-4000-9000-000000000004', 'logistique:gerer', 'Gérer les dépôts, tournées et calendriers'),
  ('00000000-0000-4000-9000-000000000005', 'preparation:consulter', 'Consulter les listes de préparation et tournées'),
  ('00000000-0000-4000-9000-000000000006', 'livraison:valider', 'Valider une tournée ou une livraison effectuée'),
  ('00000000-0000-4000-9000-000000000007', 'espace:adherent', 'Accéder à son espace adhérent');

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r.id, p.id FROM "roles" r JOIN "permissions" p ON (
  (r.nom = 'direction') OR
  (r.nom = 'salarie' AND p.code IN ('clients:gerer', 'abonnements:gerer', 'logistique:gerer', 'preparation:consulter', 'livraison:valider')) OR
  (r.nom = 'benevole' AND p.code IN ('preparation:consulter')) OR
  (r.nom = 'livreur' AND p.code IN ('preparation:consulter', 'livraison:valider')) OR
  (r.nom = 'adherent' AND p.code IN ('espace:adherent'))
);

-- Migration des rôles existants vers la table de jointure.
INSERT INTO "utilisateur_roles" ("jardin_id", "utilisateur_id", "role_id")
SELECT u."jardin_id", u."id", r."id"
FROM "utilisateurs" u
JOIN "roles" r ON r."nom" = u."role"::text;

ALTER TABLE "utilisateurs" DROP COLUMN "role";
DROP TYPE "Role";

-- Droits et isolation RLS.
GRANT SELECT ON "roles", "permissions", "role_permissions" TO cocagne_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "utilisateur_roles" TO cocagne_app;
ALTER TABLE "utilisateur_roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "utilisateur_roles" FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON "utilisateur_roles"
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

-- ---------------------------------------------------------------------------
-- 3. JARDIN
-- ---------------------------------------------------------------------------
ALTER TABLE "jardins"
  ADD COLUMN "raison_sociale" TEXT,
  ADD COLUMN "siege_social" TEXT,
  ADD COLUMN "adresse_gestion" TEXT,
  ADD COLUMN "contact" TEXT,
  ADD COLUMN "site_web" TEXT,
  ADD COLUMN "bic" VARCHAR(11),
  ADD COLUMN "part_reseau" DECIMAL(8,2);

-- ---------------------------------------------------------------------------
-- 4. FERMETURE + DÉCALER (decalages_fermetures)
-- ---------------------------------------------------------------------------
ALTER TABLE "fermetures" DROP CONSTRAINT IF EXISTS "fermetures_jardin_id_date_key";
DROP INDEX IF EXISTS "fermetures_jardin_id_date_key";
ALTER TABLE "fermetures" RENAME COLUMN "date" TO "date_debut";
ALTER TABLE "fermetures"
  ADD COLUMN "date_fin" DATE,
  ADD COLUMN "type" "TypeFermeture" NOT NULL DEFAULT 'fermeture';

UPDATE "fermetures" SET "date_fin" = "date_debut" WHERE "date_fin" IS NULL;
ALTER TABLE "fermetures" ALTER COLUMN "date_fin" SET NOT NULL;

ALTER TABLE "fermetures"
  ADD CONSTRAINT "fermetures_dates_ordre" CHECK ("date_debut" <= "date_fin");
CREATE UNIQUE INDEX "fermetures_jardin_id_id_key" ON "fermetures"("jardin_id", "id");
CREATE UNIQUE INDEX "fermetures_jardin_id_date_debut_date_fin_key"
  ON "fermetures"("jardin_id", "date_debut", "date_fin");

CREATE TABLE "decalages_fermetures" (
  "jardin_id" UUID NOT NULL,
  "fermeture_id" UUID NOT NULL,
  "tournee_id" UUID NOT NULL,
  "date_report" DATE NOT NULL,
  CONSTRAINT "decalages_fermetures_pkey" PRIMARY KEY ("fermeture_id", "tournee_id"),
  CONSTRAINT "decalages_fermetures_jardin_id_fkey"
    FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "decalages_fermetures_jardin_id_fermeture_id_fkey"
    FOREIGN KEY ("jardin_id", "fermeture_id") REFERENCES "fermetures"("jardin_id", "id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "decalages_fermetures_jardin_id_tournee_id_fkey"
    FOREIGN KEY ("jardin_id", "tournee_id") REFERENCES "tournees"("jardin_id", "id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "decalages_fermetures_jardin_id_tournee_id_idx"
  ON "decalages_fermetures"("jardin_id", "tournee_id");

GRANT SELECT, INSERT, UPDATE, DELETE ON "decalages_fermetures" TO cocagne_app;
ALTER TABLE "decalages_fermetures" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "decalages_fermetures" FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON "decalages_fermetures"
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

-- ---------------------------------------------------------------------------
-- 5. ADHERENT (CLIENT), ADHESION, PRODUIT, DEPOT
-- ---------------------------------------------------------------------------
ALTER TABLE "adherents"
  ADD COLUMN "type" "TypeClient" NOT NULL DEFAULT 'physique',
  ADD COLUMN "civilite" VARCHAR(20),
  ADD COLUMN "raison_sociale" TEXT,
  ADD COLUMN "telephone2" VARCHAR(20),
  ADD COLUMN "telephone3" VARCHAR(20),
  ADD COLUMN "profession" TEXT,
  ADD COLUMN "date_naissance" DATE,
  ADD COLUMN "commentaire" TEXT,
  ADD COLUMN "dispense_adhesion" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "adhesions"
  ADD COLUMN "date_debut" DATE,
  ADD COLUMN "date_fin" DATE,
  ADD COLUMN "statut" "StatutAdhesion" NOT NULL DEFAULT 'active';

UPDATE "adhesions" a
SET "date_debut" = s."debut", "date_fin" = s."fin"
FROM "saisons" s
WHERE s."id" = a."saison_id" AND s."jardin_id" = a."jardin_id";

ALTER TABLE "produits"
  ADD COLUMN "unite" VARCHAR(40) NOT NULL DEFAULT 'pièce',
  ADD COLUMN "marge" DECIMAL(5,2),
  ADD COLUMN "type" "TypeProduit" NOT NULL DEFAULT 'lot',
  ADD COLUMN "description" TEXT,
  ADD COLUMN "photo_url" TEXT;

ALTER TABLE "depots"
  ADD COLUMN "categorie_client_id" UUID,
  ADD COLUMN "texte_reserve" TEXT,
  ADD COLUMN "email" VARCHAR(254),
  ADD COLUMN "site_web" TEXT,
  ADD COLUMN "presentation" TEXT,
  ADD COLUMN "commentaire" TEXT,
  ADD COLUMN "referent_email" VARCHAR(254),
  ADD COLUMN "referent_telephone" VARCHAR(20),
  ADD COLUMN "creneau_livraison" TEXT;

ALTER TABLE "depots"
  ADD CONSTRAINT "depots_jardin_id_categorie_client_id_fkey"
  FOREIGN KEY ("jardin_id", "categorie_client_id")
  REFERENCES "categories_clients"("jardin_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- 6. ABONNEMENT : multi-abonnements même produit, tournee_id obligatoire, mensuelle
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS "abonnements_jardin_id_adherent_id_saison_id_produit_id_key";

ALTER TABLE "abonnements"
  ADD COLUMN "semaine_du_mois" SMALLINT;

ALTER TABLE "abonnements"
  ADD CONSTRAINT "abonnements_semaine_du_mois_plage"
  CHECK ("semaine_du_mois" IS NULL OR "semaine_du_mois" BETWEEN 1 AND 5);

UPDATE "abonnements" a
SET "tournee_id" = ar."tournee_id"
FROM (
  SELECT DISTINCT ON ("jardin_id", "depot_id") "jardin_id", "depot_id", "tournee_id"
  FROM "arrets_tournees"
  ORDER BY "jardin_id", "depot_id", "ordre" ASC
) ar
WHERE a."tournee_id" IS NULL AND a."jardin_id" = ar."jardin_id" AND a."depot_id" = ar."depot_id";

ALTER TABLE "abonnements" ALTER COLUMN "tournee_id" SET NOT NULL;

-- ---------------------------------------------------------------------------
-- 7. LIVRAISON : snapshot dépôt / tournée, motif et date initiale
-- ---------------------------------------------------------------------------
ALTER TABLE "livraisons"
  ADD COLUMN "depot_id" UUID,
  ADD COLUMN "tournee_id" UUID,
  ADD COLUMN "date_initiale" DATE,
  ADD COLUMN "motif" TEXT;

UPDATE "livraisons" l
SET "depot_id" = a."depot_id", "tournee_id" = a."tournee_id"
FROM "abonnements" a
WHERE a."jardin_id" = l."jardin_id" AND a."id" = l."abonnement_id";

ALTER TABLE "livraisons"
  ALTER COLUMN "depot_id" SET NOT NULL,
  ALTER COLUMN "tournee_id" SET NOT NULL;

CREATE INDEX "livraisons_jardin_id_depot_id_idx" ON "livraisons"("jardin_id", "depot_id");
CREATE INDEX "livraisons_jardin_id_tournee_id_idx" ON "livraisons"("jardin_id", "tournee_id");

ALTER TABLE "livraisons"
  ADD CONSTRAINT "livraisons_jardin_id_depot_id_fkey"
  FOREIGN KEY ("jardin_id", "depot_id") REFERENCES "depots"("jardin_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "livraisons"
  ADD CONSTRAINT "livraisons_jardin_id_tournee_id_fkey"
  FOREIGN KEY ("jardin_id", "tournee_id") REFERENCES "tournees"("jardin_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
