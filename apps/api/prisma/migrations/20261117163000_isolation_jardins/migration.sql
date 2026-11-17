-- Isolation des jardins par Row Level Security.
--
-- L'API se connecte avec un rôle de connexion membre de « cocagne_app » : ni
-- superutilisateur ni propriétaire des tables, il est soumis aux politiques
-- ci-dessous. Chaque requête HTTP ouvre une transaction et y fixe
-- app.jardin_id ; une ligne d'un autre jardin n'est alors ni visible, ni
-- modifiable, ni insérable. Sans jardin fixé, aucune ligne n'est visible.
--
-- Le rôle de connexion et son mot de passe sont créés hors migration
-- (npm run db:migrer), pour qu'aucun secret ne soit écrit ici.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'cocagne_app') THEN
    CREATE ROLE cocagne_app NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END
$$;

-- Jardin de la transaction en cours, ou NULL s'il n'est pas fixé.
CREATE FUNCTION jardin_courant() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('app.jardin_id', true), '')::uuid $$;

GRANT USAGE ON SCHEMA public TO cocagne_app;
GRANT EXECUTE ON FUNCTION jardin_courant() TO cocagne_app;

-- La liste des jardins est publique et en lecture seule pour l'API.
GRANT SELECT ON jardins TO cocagne_app;


GRANT SELECT, INSERT, UPDATE, DELETE ON utilisateurs TO cocagne_app;
ALTER TABLE utilisateurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilisateurs FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON utilisateurs
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON sessions TO cocagne_app;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON sessions
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON saisons TO cocagne_app;
ALTER TABLE saisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE saisons FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON saisons
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON fermetures TO cocagne_app;
ALTER TABLE fermetures ENABLE ROW LEVEL SECURITY;
ALTER TABLE fermetures FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON fermetures
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON categories_clients TO cocagne_app;
ALTER TABLE categories_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories_clients FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON categories_clients
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON types_adhesion TO cocagne_app;
ALTER TABLE types_adhesion ENABLE ROW LEVEL SECURITY;
ALTER TABLE types_adhesion FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON types_adhesion
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON adherents TO cocagne_app;
ALTER TABLE adherents ENABLE ROW LEVEL SECURITY;
ALTER TABLE adherents FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON adherents
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON adhesions TO cocagne_app;
ALTER TABLE adhesions ENABLE ROW LEVEL SECURITY;
ALTER TABLE adhesions FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON adhesions
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON produits TO cocagne_app;
ALTER TABLE produits ENABLE ROW LEVEL SECURITY;
ALTER TABLE produits FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON produits
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON depots TO cocagne_app;
ALTER TABLE depots ENABLE ROW LEVEL SECURITY;
ALTER TABLE depots FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON depots
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON tournees TO cocagne_app;
ALTER TABLE tournees ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournees FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON tournees
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON arrets_tournees TO cocagne_app;
ALTER TABLE arrets_tournees ENABLE ROW LEVEL SECURITY;
ALTER TABLE arrets_tournees FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON arrets_tournees
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON abonnements TO cocagne_app;
ALTER TABLE abonnements ENABLE ROW LEVEL SECURITY;
ALTER TABLE abonnements FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON abonnements
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());

GRANT SELECT, INSERT, UPDATE, DELETE ON livraisons TO cocagne_app;
ALTER TABLE livraisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE livraisons FORCE ROW LEVEL SECURITY;
CREATE POLICY isolation_jardin ON livraisons
  USING (jardin_id = jardin_courant())
  WITH CHECK (jardin_id = jardin_courant());
