import { readFileSync, writeFileSync } from 'node:fs';

const inventory = JSON.parse(
  // Migration 0010 predates the table rename in 0011.
  readFileSync('docs/key-conversion-inventory.json', 'utf8').replaceAll(
    '"checklists"',
    '"checklist_entries"',
  ),
);

const tables = Object.keys(inventory).sort();

const columns = tables.flatMap((table) =>
  Object.entries(inventory[table].columns).map(([column, field]) => ({
    table_name: table,
    old_column: column,
    new_column: field.pkidColumn,
    target_table: field.targetTable,
    nullable: field.nullable,
  })),
);

const functions = `
CREATE OR REPLACE FUNCTION protect_submission_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'submission history cannot be deleted' USING ERRCODE='23514'; END IF;
 IF OLD.outcome <> 'PENDING' OR NEW.outcome = 'PENDING'
 OR (to_jsonb(NEW)-ARRAY['outcome','decided_by_user_pkid','decided_at','decision_reason']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['outcome','decided_by_user_pkid','decided_at','decision_reason']) THEN
 RAISE EXCEPTION 'submission may resolve exactly once' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION protect_canonical_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.canonical AND (TG_OP='DELETE' OR NOT NEW.canonical OR NOT NEW.active OR NEW.stage<>OLD.stage OR NEW.project_pkid<>OLD.project_pkid) THEN RAISE EXCEPTION 'canonical status cannot be deleted or remapped' USING ERRCODE='23514'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION require_project_canonical_statuses() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE project_key integer;
BEGIN
 IF TG_TABLE_NAME='projects' THEN project_key:=NEW.pkid; ELSE project_key:=NEW.project_pkid; END IF;
 IF (SELECT count(*) FROM project_statuses WHERE project_pkid=project_key AND canonical AND active)<>4 THEN RAISE EXCEPTION 'project requires four canonical stages' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION validate_current_schedule_run() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.current_schedule_run_pkid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM task_schedule_calculation_runs r WHERE r.pkid=NEW.current_schedule_run_pkid AND r.project_pkid=NEW.pkid AND r.status='SUCCEEDED' AND r.input_revision=NEW.schedule_input_revision) THEN RAISE EXCEPTION 'current schedule must match successful current input revision' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION validate_checklist_entry_state() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE entry_key integer; entry checklist_entries%ROWTYPE; mapped_stage text; canonical_status boolean;
BEGIN
 IF TG_TABLE_NAME='checklist_entries' THEN entry_key:=NEW.pkid; ELSE entry_key:=NEW.checklist_entry_pkid; END IF;
 SELECT * INTO entry FROM checklist_entries WHERE pkid=entry_key;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF entry.linked_child_task_pkid IS NOT NULL THEN
 IF EXISTS(SELECT 1 FROM checklist_submissions WHERE checklist_entry_pkid=entry.pkid AND outcome='PENDING') THEN RAISE EXCEPTION 'branched source cannot retain a pending attempt' USING ERRCODE='23514'; END IF;
 RETURN NULL; END IF;
 SELECT stage,canonical INTO mapped_stage,canonical_status FROM project_statuses WHERE pkid=entry.status_pkid;
 IF (canonical_status AND mapped_stage IS DISTINCT FROM entry.effective_stage) OR (NOT canonical_status AND entry.effective_stage NOT IN('TODO','IN_PROGRESS')) THEN RAISE EXCEPTION 'effective stage must agree with status definition' USING ERRCODE='23514'; END IF;
 IF (entry.effective_stage='IN_REVIEW') IS DISTINCT FROM EXISTS(SELECT 1 FROM checklist_submissions WHERE checklist_entry_pkid=entry.pkid AND outcome='PENDING') THEN RAISE EXCEPTION 'review stage requires exactly one pending attempt' USING ERRCODE='23514'; END IF;
 IF entry.effective_stage='DONE' AND NOT EXISTS(SELECT 1 FROM checklist_submissions WHERE checklist_entry_pkid=entry.pkid AND outcome='ACCEPTED') THEN RAISE EXCEPTION 'done stage requires accepted attempt' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION validate_submission_evidence_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM checklist_submissions s JOIN task_documents d ON d.checklist_entry_pkid=s.checklist_entry_pkid WHERE s.pkid=NEW.submission_pkid AND s.project_pkid=NEW.project_pkid AND s.outcome='PENDING' AND d.pkid=NEW.document_pkid AND d.project_pkid=NEW.project_pkid AND d.kind='DELIVERABLE') THEN RAISE EXCEPTION 'evidence must belong to pending submission item deliverable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION require_document_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM task_documents WHERE pkid=NEW.pkid AND current_revision_pkid IS NULL) THEN RAISE EXCEPTION 'document requires a current definition revision' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE FUNCTION preserve_entity_identifiers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.pkid IS DISTINCT FROM OLD.pkid OR NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'entity identifiers are immutable' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION reject_uuid_projection_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'UUID row projections are read only' USING ERRCODE='55000'; END $$;
`;

const sql = `-- Prepared identity conversion; run only through an explicitly authorized migration process.
-- Every UUID and immutable JSON value remains unchanged. No application table is added.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
CREATE TEMP TABLE identity_tables(table_name text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO identity_tables SELECT jsonb_array_elements_text($tables$${JSON.stringify(tables)}$tables$::jsonb);
CREATE TEMP TABLE identity_columns(table_name text,old_column text,new_column text,target_table text,nullable boolean,PRIMARY KEY(table_name,old_column)) ON COMMIT DROP;
INSERT INTO identity_columns SELECT * FROM jsonb_to_recordset($columns$${JSON.stringify(columns)}$columns$::jsonb) AS c(table_name text,old_column text,new_column text,target_table text,nullable boolean);
DO $$
DECLARE item record; lock_names text;
BEGIN
 SELECT string_agg(format('public.%I',table_name),',' ORDER BY table_name) INTO lock_names FROM identity_tables;
 EXECUTE 'LOCK TABLE '||lock_names||' IN ACCESS EXCLUSIVE MODE';
 IF EXISTS(SELECT 1 FROM identity_tables t LEFT JOIN information_schema.columns c ON c.table_schema='public' AND c.table_name=t.table_name AND c.column_name='id' WHERE c.udt_name IS DISTINCT FROM 'uuid') THEN RAISE EXCEPTION 'expected the reviewed UUID schema before conversion'; END IF;
 IF EXISTS(SELECT 1 FROM information_schema.columns c JOIN identity_tables t USING(table_name) WHERE c.table_schema='public' AND c.column_name='pkid') THEN RAISE EXCEPTION 'numeric keys already exist; review migration ledger'; END IF;
 IF EXISTS(SELECT 1 FROM pg_constraint fk JOIN pg_class parent ON parent.oid=fk.confrelid JOIN pg_namespace n ON n.oid=parent.relnamespace JOIN identity_tables t ON t.table_name=parent.relname WHERE fk.contype='f' AND n.nspname='public' AND fk.conrelid NOT IN(SELECT to_regclass('public.'||quote_ident(table_name)) FROM identity_tables)) THEN RAISE EXCEPTION 'external foreign keys require explicit conversion review'; END IF;

END $$;
CREATE TEMP TABLE identity_trigger_states ON COMMIT DROP AS
 SELECT t.relname AS table_name,tr.tgname,tr.tgenabled FROM pg_trigger tr JOIN pg_class t ON t.oid=tr.tgrelid JOIN pg_namespace n ON n.oid=t.relnamespace JOIN identity_tables it ON it.table_name=t.relname WHERE n.nspname='public' AND NOT tr.tgisinternal;
CREATE TEMP TABLE identity_old_columns ON COMMIT DROP AS
 SELECT c.table_name,c.column_name,c.ordinal_position FROM information_schema.columns c JOIN identity_tables t USING(table_name) WHERE c.table_schema='public';
CREATE TEMP TABLE identity_constraints ON COMMIT DROP AS
 SELECT t.relname AS table_name,c.conname,c.contype,pg_get_constraintdef(c.oid,true) AS definition,
 ARRAY(SELECT a.attname::text FROM unnest(c.conkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=k.num ORDER BY k.pos) AS own_columns,
 rt.relname AS target_table,
 ARRAY(SELECT a.attname::text FROM unnest(c.confkey) WITH ORDINALITY k(num,pos) JOIN pg_attribute a ON a.attrelid=c.confrelid AND a.attnum=k.num ORDER BY k.pos) AS target_columns,
 c.confupdtype,c.confdeltype,c.confmatchtype,c.condeferrable,c.condeferred,c.convalidated
 FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace JOIN identity_tables it ON it.table_name=t.relname LEFT JOIN pg_class rt ON rt.oid=c.confrelid WHERE n.nspname='public' AND c.contype IN('p','u','c','x','f');
CREATE TEMP TABLE identity_indexes ON COMMIT DROP AS
 SELECT i.relname AS index_name,t.relname AS table_name,pg_get_indexdef(i.oid) AS definition FROM pg_index ix JOIN pg_class i ON i.oid=ix.indexrelid JOIN pg_class t ON t.oid=ix.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace JOIN identity_tables it ON it.table_name=t.relname WHERE n.nspname='public' AND NOT EXISTS(SELECT 1 FROM pg_constraint c WHERE c.conindid=i.oid);
-- Trigger disabling below is confined to this locked transaction; original states are restored.
DO $$
DECLARE item record; table_item record; missing bigint;
BEGIN
 FOR table_item IN SELECT * FROM identity_tables ORDER BY table_name LOOP EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER USER',table_item.table_name); END LOOP;
 FOR item IN SELECT * FROM identity_constraints WHERE contype='f' ORDER BY table_name,conname LOOP EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I',item.table_name,item.conname); END LOOP;
 FOR item IN SELECT * FROM identity_indexes ORDER BY table_name,index_name LOOP EXECUTE format('DROP INDEX public.%I',item.index_name); END LOOP;
 FOR table_item IN SELECT * FROM identity_tables ORDER BY table_name LOOP
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN pkid integer GENERATED BY DEFAULT AS IDENTITY',table_item.table_name);
  EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I UNIQUE(id)',table_item.table_name,table_item.table_name||'_public_id_unique');
 END LOOP;
 FOR item IN SELECT * FROM identity_columns ORDER BY table_name,old_column LOOP
  EXECUTE format('ALTER TABLE public.%I ADD COLUMN %I integer',item.table_name,'__next_'||item.new_column);
  EXECUTE format('UPDATE public.%I source SET %I=reference.pkid FROM public.%I reference WHERE source.%I=reference.id',item.table_name,'__next_'||item.new_column,item.target_table,item.old_column);
  EXECUTE format('SELECT count(*) FROM public.%I WHERE %I IS NOT NULL AND %I IS NULL',item.table_name,item.old_column,'__next_'||item.new_column) INTO missing;
  IF missing<>0 THEN RAISE EXCEPTION 'unresolved relationship in %.%',item.table_name,item.old_column; END IF;
 END LOOP;
 FOR item IN SELECT * FROM identity_constraints WHERE contype<>'f' ORDER BY table_name,conname LOOP EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I',item.table_name,item.conname); END LOOP;
 FOR item IN SELECT * FROM identity_columns ORDER BY table_name,old_column LOOP
  EXECUTE format('ALTER TABLE public.%I DROP COLUMN %I',item.table_name,item.old_column);
  EXECUTE format('ALTER TABLE public.%I RENAME COLUMN %I TO %I',item.table_name,'__next_'||item.new_column,item.new_column);
  IF NOT item.nullable THEN EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I SET NOT NULL',item.table_name,item.new_column); END IF;
  EXECUTE format('COMMENT ON COLUMN public.%I.%I IS %L',item.table_name,item.new_column,'Internal numeric relationship to '||item.target_table||'.pkid. Public UUID is a read-only projection.');
 END LOOP;
END $$;
DO $$
DECLARE item record; col record; definition text; own_names text; target_names text; action_update text; action_delete text;
BEGIN
 FOR item IN SELECT * FROM identity_constraints WHERE contype<>'f' ORDER BY CASE WHEN contype='p' THEN 0 ELSE 1 END,table_name,conname LOOP
  definition:=item.definition;
  IF item.contype='p' THEN definition:='PRIMARY KEY(pkid)';
  ELSE
   FOR col IN SELECT * FROM identity_columns WHERE table_name=item.table_name LOOP definition:=regexp_replace(definition,'\\m'||col.old_column||'\\M',col.new_column,'g'); END LOOP;
   IF 'id'=ANY(item.own_columns) AND cardinality(item.own_columns)>1 AND item.contype IN('u','c','x') THEN definition:=regexp_replace(definition,'\\mid\\M','pkid','g'); END IF;
  END IF;
  EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I %s',item.table_name,item.conname,definition);
 END LOOP;
 FOR item IN SELECT * FROM identity_constraints WHERE contype='f' ORDER BY table_name,conname LOOP
  SELECT string_agg(quote_ident(CASE WHEN c.name='id' THEN 'pkid' ELSE coalesce(m.new_column,c.name) END),',' ORDER BY c.pos) INTO own_names FROM unnest(item.own_columns) WITH ORDINALITY c(name,pos) LEFT JOIN identity_columns m ON m.table_name=item.table_name AND m.old_column=c.name;
  SELECT string_agg(quote_ident(CASE WHEN c.name='id' THEN 'pkid' ELSE coalesce(m.new_column,c.name) END),',' ORDER BY c.pos) INTO target_names FROM unnest(item.target_columns) WITH ORDINALITY c(name,pos) LEFT JOIN identity_columns m ON m.table_name=item.target_table AND m.old_column=c.name;
  action_update:=CASE item.confupdtype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT' END;
  action_delete:=CASE item.confdeltype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT' WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT' END;
  definition:=format('FOREIGN KEY(%s) REFERENCES public.%I(%s) MATCH %s ON UPDATE %s ON DELETE %s%s%s%s',own_names,item.target_table,target_names,CASE item.confmatchtype WHEN 'f' THEN 'FULL' ELSE 'SIMPLE' END,action_update,action_delete,CASE WHEN item.condeferrable THEN ' DEFERRABLE' ELSE ' NOT DEFERRABLE' END,CASE WHEN item.condeferred THEN ' INITIALLY DEFERRED' ELSE ' INITIALLY IMMEDIATE' END,CASE WHEN NOT item.convalidated THEN ' NOT VALID' ELSE '' END);
  EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I %s',item.table_name,item.conname,definition);
 END LOOP;
 FOR item IN SELECT * FROM identity_indexes ORDER BY table_name,index_name LOOP
  definition:=item.definition;
  FOR col IN SELECT * FROM identity_columns WHERE table_name=item.table_name LOOP definition:=regexp_replace(definition,'\\m'||col.old_column||'\\M',col.new_column,'g'); END LOOP;
  EXECUTE definition;
 END LOOP;
END $$;
${functions}
DO $$
DECLARE item record; col record; projection text; action text; state text;
BEGIN
 FOR item IN SELECT * FROM identity_tables ORDER BY table_name LOOP
  SELECT string_agg(CASE WHEN m.old_column IS NULL THEN format('source.%I',c.column_name) ELSE format('(SELECT reference.id FROM public.%I reference WHERE reference.pkid=source.%I) AS %I',m.target_table,m.new_column,c.column_name) END,',' ORDER BY c.ordinal_position) INTO projection FROM identity_old_columns c LEFT JOIN identity_columns m ON m.table_name=c.table_name AND m.old_column=c.column_name WHERE c.table_name=item.table_name;
  EXECUTE format('CREATE VIEW public.%I AS SELECT %s FROM public.%I source',item.table_name||'_uuid_rows',projection,item.table_name);
  EXECUTE format('CREATE TRIGGER uuid_projection_read_only INSTEAD OF INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION reject_uuid_projection_write()',item.table_name||'_uuid_rows');
  EXECUTE format('COMMENT ON VIEW public.%I IS %L',item.table_name||'_uuid_rows','Read-only UUID projection for explicit query contracts; contains no numeric primary or foreign keys.');
  EXECUTE format('CREATE TRIGGER immutable_entity_identifiers BEFORE UPDATE OF pkid,id ON public.%I FOR EACH ROW EXECUTE FUNCTION preserve_entity_identifiers()',item.table_name);
 END LOOP;
 FOR item IN SELECT * FROM identity_trigger_states ORDER BY table_name,tgname LOOP
  action:=CASE item.tgenabled WHEN 'D' THEN 'DISABLE' WHEN 'R' THEN 'ENABLE REPLICA' WHEN 'A' THEN 'ENABLE ALWAYS' ELSE 'ENABLE' END;
  EXECUTE format('ALTER TABLE public.%I %s TRIGGER %I',item.table_name,action,item.tgname);
 END LOOP;
END $$;
`;

writeFileSync(
  'src/database/migrations/sql/0010_internal_numeric_identity.sql',
  sql,
);

console.log(
  'Prepared ordered numeric identity migration and41read-only UUID query projections.',
);
