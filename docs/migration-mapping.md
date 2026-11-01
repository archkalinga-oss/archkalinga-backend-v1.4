> Current update: migration 0010 changes internal primary/foreign keys while retaining every public UUID and stored JSON identifier. The sections below describe the original fresh 1.4 baseline. Follow numeric-identity-migration.md and key-conversion-inventory.json for the prepared populated conversion; no migration has been applied to existing application data.

# Schema and data-preserving mapping

This task creates a separate fresh 1.4 application. It does not import data or connect to an existing application database.

The current 1.3 source has 41 application tables after migrations 0001–0009. Every retained final table name/column has the same storage meaning in 1.4; TypeORM properties use explicit camelCase mappings and named relations. Join rows keep their UUID IDs. All original SQL assets are byte-preserved and wrapped as ordered TypeORM migrations. Migration metadata changes from the Drizzle ledger to public.typeorm_migrations and is not an application table. No implicit join tables, compatibility views or extra writable facts were added.

PostgreSQL constraints/triggers, composite same-project FKs, partial uniqueness and deferred checks remain the schema authority. Entity defaults mirror reviewed SQL, but `synchronize:false` and `migrationsRun:false` prevent the ORM from rewriting integrity. `down` refuses destructive rollback. Build copies SQL assets beside emitted wrappers.

For the separately configured fresh 1.4 database, the explicit migration runner applies the chain atomically. Test installation runs only against a fresh container with a generated connection URL. Default port 5432 does not authorize using a database found there.

If a future, separately authorized rollout must preserve existing data, first snapshot/back up and rehearse on an isolated copy. Compare all source SQL hashes, columns/types/defaults, indexes/FKs/triggers, stored JSON/history identities and 41-table inventory. Do not replay CREATE TABLE migrations on populated data. Design an explicit reviewed TypeORM-ledger adoption after schema equivalence, then prove transactionally that current schedule pointers, accepted submissions/evidence, review rounds, document revisions, actor identities and retry records retain their meaning. Never edit old saved request hashes/results or immutable audit payloads as a naming migration.

The task create adapter reconstructs the source normalized assignment/checklist request for saved-result fingerprints. Public fields such as checklistItemId and receipt remain compatibility boundaries; storage uses checklist_entry_id and saved_request_results. A future populated rollout must test old/new retry equivalence for each operation, including task submission input and file fingerprints, before ledger adoption. No populated migration or live database compatibility is claimed by fresh-database tests.
