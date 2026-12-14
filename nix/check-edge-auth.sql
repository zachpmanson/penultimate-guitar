-- The historical cutover deletes unmapped accounts, folders and saved tabs.
-- Never apply it unattended to a populated pre-cutover installation.
DO $$
BEGIN
  IF to_regclass('"User"') IS NULL THEN
    RETURN;
  END IF;

  IF EXISTS (SELECT FROM "User") AND NOT EXISTS (
    SELECT FROM "_prisma_migrations"
    WHERE migration_name = '20260827100001_stage2_cutover_to_edge_auth'
      AND finished_at IS NOT NULL AND rolled_back_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Automatic migration stopped: back up the database and review the edge-auth account mapping and deletion before migrating manually.';
  END IF;
END $$;
