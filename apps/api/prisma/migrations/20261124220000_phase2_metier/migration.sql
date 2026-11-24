-- Phase 2 : réglages du jardin, dépôts/tournées et abonnements.
-- Aucune nouvelle table métier : les politiques RLS existantes continuent de
-- couvrir ces colonnes. Seule la fiche « jardins » reçoit une politique d'écriture
-- limitée au jardin de la transaction.

CREATE TYPE "CategorieDepot" AS ENUM ('ouvert', 'reserve', 'professionnel');
CREATE TYPE "PeriodeAdhesion" AS ENUM ('annee_civile', 'avril_mars');
CREATE TYPE "StatutAbonnement" AS ENUM ('actif', 'suspendu', 'termine');

ALTER TABLE "jardins"
  ADD COLUMN "adresse" TEXT,
  ADD COLUMN "siret" VARCHAR(14),
  ADD COLUMN "logo_url" TEXT,
  ADD COLUMN "email" VARCHAR(254),
  ADD COLUMN "telephone" VARCHAR(20),
  ADD COLUMN "iban" TEXT,
  ADD COLUMN "ics" TEXT,
  ADD COLUMN "soumis_tva" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "periode_adhesion" "PeriodeAdhesion" NOT NULL DEFAULT 'annee_civile',
  ADD COLUMN "date_charniere" VARCHAR(5),
  ADD COLUMN "tarif_trimestriel" DECIMAL(8,2);

ALTER TABLE "depots"
  ADD COLUMN "categorie" "CategorieDepot" NOT NULL DEFAULT 'ouvert',
  ADD COLUMN "mot_de_passe" TEXT,
  ADD COLUMN "photo_url" TEXT,
  ADD COLUMN "referent" TEXT,
  ADD COLUMN "telephone" VARCHAR(20),
  ADD COLUMN "horaires" TEXT;

ALTER TABLE "tournees"
  ADD COLUMN "nom_court" TEXT,
  ADD COLUMN "jour_preparation" SMALLINT,
  ADD COLUMN "couleur" TEXT NOT NULL DEFAULT '#c8ec5a';

ALTER TABLE "abonnements"
  ADD COLUMN "tournee_id" UUID,
  ADD COLUMN "nombre_livraisons" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN "parite" SMALLINT,
  ADD COLUMN "statut" "StatutAbonnement" NOT NULL DEFAULT 'actif';

CREATE INDEX "abonnements_jardin_id_depot_id_idx" ON "abonnements"("jardin_id", "depot_id");
CREATE INDEX "abonnements_jardin_id_tournee_id_idx" ON "abonnements"("jardin_id", "tournee_id");
CREATE UNIQUE INDEX "abonnements_jardin_id_adherent_id_saison_id_produit_id_key"
  ON "abonnements"("jardin_id", "adherent_id", "saison_id", "produit_id");

ALTER TABLE "abonnements"
  ADD CONSTRAINT "abonnements_jardin_id_tournee_id_fkey"
  FOREIGN KEY ("jardin_id", "tournee_id") REFERENCES "tournees"("jardin_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "jardins"
  ADD CONSTRAINT "jardins_siret_format" CHECK ("siret" IS NULL OR "siret" ~ '^[0-9]{14}$'),
  ADD CONSTRAINT "jardins_date_charniere_format" CHECK (
    "date_charniere" IS NULL OR "date_charniere" ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'
  );

ALTER TABLE "saisons"
  ADD CONSTRAINT "saisons_dates_ordre" CHECK ("debut" <= "fin");

ALTER TABLE "depots"
  ADD CONSTRAINT "depots_capacite_positive" CHECK ("capacite" IS NULL OR "capacite" >= 0);

ALTER TABLE "tournees"
  ADD CONSTRAINT "tournees_jour_livraison" CHECK ("jour_semaine" BETWEEN 1 AND 7),
  ADD CONSTRAINT "tournees_jour_preparation" CHECK ("jour_preparation" BETWEEN 1 AND 7),
  ADD CONSTRAINT "tournees_couleur_hex" CHECK ("couleur" ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE "abonnements"
  ADD CONSTRAINT "abonnements_dates_ordre" CHECK ("fin" IS NULL OR "debut" <= "fin"),
  ADD CONSTRAINT "abonnements_nombre_positif" CHECK ("nombre_livraisons" > 0),
  ADD CONSTRAINT "abonnements_parite" CHECK ("parite" IS NULL OR "parite" IN (0, 1));

-- L'API peut modifier la fiche du jardin courant, jamais celle d'un autre.
GRANT UPDATE ON "jardins" TO "cocagne_app";
ALTER TABLE "jardins" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lecture_publique_jardins" ON "jardins";
CREATE POLICY "lecture_publique_jardins" ON "jardins" FOR SELECT USING (true);
DROP POLICY IF EXISTS "modification_jardin_courant" ON "jardins";
CREATE POLICY "modification_jardin_courant" ON "jardins" FOR UPDATE
  USING ("id" = "jardin_courant())
  WITH CHECK ("id" = "jardin_courant());
