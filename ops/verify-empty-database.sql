-- Read-only assertions for the first rollout; no demo or business rows are added.
DO $$
DECLARE
  item record;
  row_count bigint;
  table_count integer := 0;
BEGIN
  FOR item IN
    SELECT table_schema, table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name <> 'typeorm_migrations'
  LOOP
    table_count := table_count + 1;
    EXECUTE format('SELECT count(*) FROM %I.%I', item.table_schema, item.table_name) INTO row_count;
    IF row_count <> 0 THEN
      RAISE EXCEPTION 'Expected an empty application table: %', item.table_name;
    END IF;
  END LOOP;
  IF table_count <> 41 THEN
    RAISE EXCEPTION 'Expected 41 application tables, found %', table_count;
  END IF;
  IF (SELECT count(*) FROM typeorm_migrations) <> 14 THEN
    RAISE EXCEPTION 'Expected all 14 migrations';
  END IF;
END $$;
