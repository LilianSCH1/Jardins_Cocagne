-- Phase 3 : espace adhérent.
--
-- Consentements RGPD et lien iCal sur la fiche adhérent, absence annoncée sur
-- la livraison, et file d'envoi des e-mails. La file est écrite dans la même
-- transaction que l'action qui la déclenche : un e-mail n'est jamais annoncé
-- pour une inscription annulée, ni perdu si Redis est indisponible.

CREATE TYPE "StatutNotification" AS ENUM ('en_attente', 'envoyee', 'echec');

-- Nouvelle valeur seulement : aucune ligne ne l'utilise dans cette migration.
ALTER TYPE "StatutLivraison" ADD VALUE 'absence_signalee';

ALTER TABLE "adherents"
  ADD COLUMN "accepte_mails" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "accepte_sms" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "consentement_le" TIMESTAMPTZ(6),
  ADD COLUMN "jeton_calendrier" VARCHAR(64);

CREATE UNIQUE INDEX "adherents_jeton_calendrier_key" ON "adherents"("jeton_calendrier");

ALTER TABLE "livraisons" ADD COLUMN "absence_signalee_le" TIMESTAMPTZ(6);

CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "jardin_id" UUID NOT NULL,
    "adherent_id" UUID,
    "destinataire" VARCHAR(254) NOT NULL,
    "sujet" TEXT NOT NULL,
    "corps" TEXT NOT NULL,
    "statut" "StatutNotification" NOT NULL DEFAULT 'en_attente',
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "cree_le" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "envoyee_le" TIMESTAMPTZ(6),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notifications_jardin_id_statut_idx" ON "notifications"("jardin_id", "statut");

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_jardin_id_fkey"
  FOREIGN KEY ("jardin_id") REFERENCES "jardins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Clé composite : une notification ne peut viser qu'un adhérent du même jardin.
ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_jardin_id_adherent_id_fkey"
  FOREIGN KEY ("jardin_id", "adherent_id") REFERENCES "adherents"("jardin_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Même isolation que les autres tables métier (migration « isolation_jardins »).
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO cocagne_app;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON notifications
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());
