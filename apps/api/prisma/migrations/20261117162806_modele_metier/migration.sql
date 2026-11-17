-- CreateEnum
CREATE TYPE "Role" AS ENUM ('direction', 'salarie', 'benevole', 'livreur', 'adherent');

-- CreateEnum
CREATE TYPE "Frequence" AS ENUM ('hebdomadaire', 'quinzaine');

-- CreateEnum
CREATE TYPE "StatutLivraison" AS ENUM ('prevue', 'livree', 'absence', 'reportee');

-- AlterTable
ALTER TABLE "jardins" ALTER COLUMN "nom" SET DATA TYPE TEXT,
ALTER COLUMN "ville" SET DATA TYPE TEXT,
ALTER COLUMN "cree_le" SET DATA TYPE TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "utilisateurs" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "mot_de_passe" TEXT NOT NULL,
    "echecs_connexion" INTEGER NOT NULL DEFAULT 0,
    "verrouille_jusqua" TIMESTAMPTZ(6),
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "utilisateur_id" UUID NOT NULL,
    "empreinte" CHAR(64) NOT NULL,
    "expire_le" TIMESTAMPTZ(6) NOT NULL,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saisons" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "debut" DATE NOT NULL,
    "fin" DATE NOT NULL,

    CONSTRAINT "saisons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fermetures" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "motif" TEXT NOT NULL,

    CONSTRAINT "fermetures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories_clients" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,

    CONSTRAINT "categories_clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "types_adhesion" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "montant" DECIMAL(8,2) NOT NULL,

    CONSTRAINT "types_adhesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adherents" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "utilisateur_id" UUID,
    "categorie_id" UUID,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" VARCHAR(254),
    "telephone" VARCHAR(20),
    "adresse" TEXT,
    "code_postal" CHAR(5) NOT NULL,
    "ville" TEXT NOT NULL,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "adherents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adhesions" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "adherent_id" UUID NOT NULL,
    "type_adhesion_id" UUID NOT NULL,
    "saison_id" UUID NOT NULL,
    "payee_le" DATE,

    CONSTRAINT "adhesions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produits" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "prix" DECIMAL(8,2) NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "produits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "depots" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "adresse" TEXT NOT NULL,
    "code_postal" CHAR(5) NOT NULL,
    "ville" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "capacite" INTEGER,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "depots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournees" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "nom" TEXT NOT NULL,
    "jour_semaine" SMALLINT NOT NULL,

    CONSTRAINT "tournees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "arrets_tournees" (
    "jardin_id" UUID NOT NULL,
    "tournee_id" UUID NOT NULL,
    "depot_id" UUID NOT NULL,
    "ordre" SMALLINT NOT NULL,

    CONSTRAINT "arrets_tournees_pkey" PRIMARY KEY ("tournee_id","depot_id")
);

-- CreateTable
CREATE TABLE "abonnements" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "adherent_id" UUID NOT NULL,
    "produit_id" UUID NOT NULL,
    "depot_id" UUID NOT NULL,
    "saison_id" UUID NOT NULL,
    "frequence" "Frequence" NOT NULL,
    "debut" DATE NOT NULL,
    "fin" DATE,

    CONSTRAINT "abonnements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "livraisons" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "abonnement_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "statut" "StatutLivraison" NOT NULL DEFAULT 'prevue',

    CONSTRAINT "livraisons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_jardin_id_id_key" ON "utilisateurs"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_jardin_id_email_key" ON "utilisateurs"("jardin_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_empreinte_key" ON "sessions"("empreinte");

-- CreateIndex
CREATE INDEX "sessions_jardin_id_utilisateur_id_idx" ON "sessions"("jardin_id", "utilisateur_id");

-- CreateIndex
CREATE UNIQUE INDEX "saisons_jardin_id_id_key" ON "saisons"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "saisons_jardin_id_nom_key" ON "saisons"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "fermetures_jardin_id_date_key" ON "fermetures"("jardin_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "categories_clients_jardin_id_id_key" ON "categories_clients"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_clients_jardin_id_nom_key" ON "categories_clients"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "types_adhesion_jardin_id_id_key" ON "types_adhesion"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "types_adhesion_jardin_id_nom_key" ON "types_adhesion"("jardin_id", "nom");

-- CreateIndex
CREATE INDEX "adherents_jardin_id_nom_idx" ON "adherents"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "adherents_jardin_id_id_key" ON "adherents"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "adherents_jardin_id_utilisateur_id_key" ON "adherents"("jardin_id", "utilisateur_id");

-- CreateIndex
CREATE UNIQUE INDEX "adhesions_jardin_id_adherent_id_saison_id_key" ON "adhesions"("jardin_id", "adherent_id", "saison_id");

-- CreateIndex
CREATE UNIQUE INDEX "produits_jardin_id_id_key" ON "produits"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "produits_jardin_id_nom_key" ON "produits"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "depots_jardin_id_id_key" ON "depots"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "depots_jardin_id_nom_key" ON "depots"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "tournees_jardin_id_id_key" ON "tournees"("jardin_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "tournees_jardin_id_nom_key" ON "tournees"("jardin_id", "nom");

-- CreateIndex
CREATE UNIQUE INDEX "arrets_tournees_tournee_id_ordre_key" ON "arrets_tournees"("tournee_id", "ordre");

-- CreateIndex
CREATE INDEX "abonnements_jardin_id_adherent_id_idx" ON "abonnements"("jardin_id", "adherent_id");

-- CreateIndex
CREATE UNIQUE INDEX "abonnements_jardin_id_id_key" ON "abonnements"("jardin_id", "id");

-- CreateIndex
CREATE INDEX "livraisons_jardin_id_date_idx" ON "livraisons"("jardin_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "livraisons_abonnement_id_date_key" ON "livraisons"("abonnement_id", "date");

-- AddForeignKey
ALTER TABLE "utilisateurs" ADD CONSTRAINT "utilisateurs_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_jardin_id_utilisateur_id_fkey" FOREIGN KEY ("jardin_id", "utilisateur_id") REFERENCES "utilisateurs"("jardin_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saisons" ADD CONSTRAINT "saisons_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fermetures" ADD CONSTRAINT "fermetures_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories_clients" ADD CONSTRAINT "categories_clients_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "types_adhesion" ADD CONSTRAINT "types_adhesion_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adherents" ADD CONSTRAINT "adherents_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adherents" ADD CONSTRAINT "adherents_jardin_id_utilisateur_id_fkey" FOREIGN KEY ("jardin_id", "utilisateur_id") REFERENCES "utilisateurs"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adherents" ADD CONSTRAINT "adherents_jardin_id_categorie_id_fkey" FOREIGN KEY ("jardin_id", "categorie_id") REFERENCES "categories_clients"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adhesions" ADD CONSTRAINT "adhesions_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adhesions" ADD CONSTRAINT "adhesions_jardin_id_adherent_id_fkey" FOREIGN KEY ("jardin_id", "adherent_id") REFERENCES "adherents"("jardin_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adhesions" ADD CONSTRAINT "adhesions_jardin_id_type_adhesion_id_fkey" FOREIGN KEY ("jardin_id", "type_adhesion_id") REFERENCES "types_adhesion"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "adhesions" ADD CONSTRAINT "adhesions_jardin_id_saison_id_fkey" FOREIGN KEY ("jardin_id", "saison_id") REFERENCES "saisons"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produits" ADD CONSTRAINT "produits_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "depots" ADD CONSTRAINT "depots_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournees" ADD CONSTRAINT "tournees_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arrets_tournees" ADD CONSTRAINT "arrets_tournees_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arrets_tournees" ADD CONSTRAINT "arrets_tournees_jardin_id_tournee_id_fkey" FOREIGN KEY ("jardin_id", "tournee_id") REFERENCES "tournees"("jardin_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arrets_tournees" ADD CONSTRAINT "arrets_tournees_jardin_id_depot_id_fkey" FOREIGN KEY ("jardin_id", "depot_id") REFERENCES "depots"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_jardin_id_adherent_id_fkey" FOREIGN KEY ("jardin_id", "adherent_id") REFERENCES "adherents"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_jardin_id_produit_id_fkey" FOREIGN KEY ("jardin_id", "produit_id") REFERENCES "produits"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_jardin_id_depot_id_fkey" FOREIGN KEY ("jardin_id", "depot_id") REFERENCES "depots"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_jardin_id_saison_id_fkey" FOREIGN KEY ("jardin_id", "saison_id") REFERENCES "saisons"("jardin_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "livraisons" ADD CONSTRAINT "livraisons_jardin_id_fkey" FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "livraisons" ADD CONSTRAINT "livraisons_jardin_id_abonnement_id_fkey" FOREIGN KEY ("jardin_id", "abonnement_id") REFERENCES "abonnements"("jardin_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
