# Implementation plan

1. Inventory current 1.3 requirements, migrations, contracts/tests/integrations; inspect 1.2 configuration and REIMS organization. Confirm target absent; create separate 1.4 without changing source repositories.
2. Preserve41 application tables through explicit feature-owned TypeORM entities and byte-preserved SQL migration assets. Keep constraints, triggers, precision, explicit join identities and disabled synchronization.
3. Establish compatible Express/TypeORM/class DTO/XState runtime, isolated test harness, separate DB/queue settings and real provider adapters without credentials.
4. Implement users/workspaces/projects, task/checklist/scheduling operations, documents/change requests, atomic history/retries/delivery and scoped notifications. Preserve public contracts; exclude imports/reporting.
5. Verify meaningful pure rules and isolated PostgreSQL/API/worker behavior, including permission failures, replay, stale revisions, rollback, exact history and concurrent decisions. Reconcile source response schemas.
6. Produce maps/manual API guide/migration plan/readiness gaps; run all checks on Node 24 and record exact outcomes. Install the completed separate project. No deployment or existing database migration.

All phases are authorized. Current evidence is in progress.md. Provider configuration is separately approval-gated; this does not block independent implementation/testing.

## Authorized numeric identity and serializer update

7. Inspect actual REIMS base/user/role entities, DTOs, services, serializers and wiring; inventory every key/reference before mapping changes. Preserve all existing uncommitted 1.4 work and modify only 1.4.
8. Prepare migration 0010 for internal numeric identities and 117 numeric relationship columns, preserving all public UUIDs, 41 application tables, tenant constraints, history and immutable payloads. Keep explicit readonly projections and one writable relation per stored fact.
9. Adapt transaction-scoped services/queries to authorized entity resolution, primary-key relation persistence and UUID responses. Add feature-local default-excluded serializers and actual mapping for plain/raw/arrays/nested/auth/error/SSE output.
10. Verify the full UUID → authorized entity → numeric relation → UUID response path, populated all-table migration/rollback, privacy and existing concurrency/workflow contracts in isolated databases. Update navigation/allowlist/migration documentation and exact progress; apply no migration to existing application data.

## Authorized relation-only entity refactor

11. Remove234 duplicate FK declarations from117 relations across40 entities; preserve all41 identities and physical mappings. Review actual REIMS convention read-only.
12. Adapt scoped reads/writes, authorization, UUID response/history mapping and fixtures to named relations with explicit fields, pagination and lock ordering; no global eager loading or scalar aliases.
13. Verify computed TypeORM metadata, safe nested/nullable/array/circular serialization, unchanged API contracts and isolated PostgreSQL behavior. Update current navigation and exact progress. No schema migration or existing database operation is authorized for this refactor.
