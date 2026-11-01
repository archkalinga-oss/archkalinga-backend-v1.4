# ArchKalinga backend 1.4

A separate NestJS Express / TypeORM backend for accounts, tasks/checklists, change requests and documents. The 41-table model and reviewed PostgreSQL integrity rules are retained. Task state/progress remains derived; XState expresses real checklist and change-request transitions.

Use Node 24.22 (supported >=24.15 <25). Install with `npm ci`. Copy `.env.example` to a Git-ignored `.env` and configure a **separate** `archkalinga_v14` database. Default PostgreSQL port is5432. Do not point this project at 1.3. Schema synchronization and startup migrations are disabled; `npm run migration:run` is an explicit operation for an authorized, confirmed fresh 1.4 database. The database-name guard prevents accidental cross-version use but does not prove that a database is disposable.

`npm run build`, `npm start` and `npm run start:worker` run the API and separate background worker. API default port 7014; Redis default 6384 and a separate v14 queue/heartbeat namespace. Interactive API documentation is at `/api/docs` (JSON at `/api/docs-json`). Builds regenerate `docs/openapi.json` and the served contract from current controller/DTO requests plus reviewed response schemas. See [Swagger maintenance](docs/swagger-maintenance.md). Frontend developers should start with the [API integration contract](docs/frontend-api-contract.md) and [complete endpoint reference](docs/frontend-api-endpoints.md).

For development, run `npm run start:dev` (standard Nest CLI `nest start --watch`). Nest compiles TypeScript, watches source changes and copies the SQL/contract assets. The application loads `.env` through dotenv. Restart the command after changing environment settings. Press Ctrl+C to stop. The configured PostgreSQL and Redis services must be available; this command does not run migrations.

The ignored local `.env` now has user-authorized S3/email settings from 1.3 and database/`SECRET_KEY` settings from 1.2. The database name is separately set to `archkalinga_v14`; it has not been created or migrated. See [configuration](docs/configuration.md). The email test adapter intentionally records messages only in memory. It is not a working email deployment. Provider connectivity, private storage permissions and deliverability remain unverified; actual provider operations require authorization.

## Entity and response pattern

See [the relation-only refactor and example](docs/relation-centered-refactor.md) for the current convention.

The internal primary key is generated numeric `pkid`; the public `id` remains the original UUID. All 41 entities share `NumericEntity` while retaining their existing revision/timestamp behavior. Services resolve authorized UUIDs transactionally and assign relations. The 117 stored foreign-key columns are numeric; named relations are their only entity properties. Explicit relation selections and `*_uuid_rows` SQL projections supply compatible UUID boundary reads without duplicate entity FK properties. Public input/output and JWT identifiers stay UUIDs.

Feature-local default-excluded serializers explicitly map every JSON endpoint, nested user and array; the actual HTTP mapper also handles plain/raw rows. Intentional authentication tokens remain available only in their reviewed responses. See [identity/relation/serializer navigation](docs/entity-dto-service-serializer-map.md), [serializer allowlists and wiring](docs/serialization-navigation.md), [key inventory](docs/key-conversion-inventory.json), and [prepared migration plan](docs/numeric-identity-migration.md).

**Migration 0010 has not been applied to existing application data.** Current code requires the matching converted schema for future deployment; do not run it on an older schema or enable automatic synchronization. Populated conversion/recovery tests use disposable databases only.

## Navigation

- `src/users`: authentication, rotating sessions, recovery, profile/admin/discovery and account permissions.
- `src/workspaces`, `src/projects`: memberships, roles, invitations, ownership, classifications/statuses.
- `src/tasks`: task creation/assignment/structure/task-submissions, operational tree/board/search/comments in the shared tasks folders, separate task-view and task-comment controllers/services, checklist execution/review/reopen, immutable evidence and notes; schedule inputs/dependencies/calendars/planning, pure calculations and immutable runs/results. Scheduling is task functionality in the existing tasks folders.
- `src/documents`, `src/change-requests`: separate definition/version and request/review/conversation lifecycles.
- `src/common/request-deduplication`, `src/activity`, `src/common/background-jobs`, `src/notifications`, `src/common/storage`: request deduplication, audit, background jobs, inbox and provider adapters.
- `src/database`: EntityManager transactions, explicit entity registry and reviewed SQL-preserving migrations.
- `src/configuration`: shared validated environment settings for API, worker and provider adapters.
- `src/common`: shared HTTP health checks, filters, contracts, response mapping, base entities and errors.

Feature adapters and transaction helpers share their feature services folders; session cookie writers live with user controllers, and audit-field allowlists live with each feature serializers folder. See [the organization review](docs/code-organization-review.md) for reviewed and retained boundaries.

See [the developer walkthrough](docs/add-an-api.md), [table/module map](docs/module-table-map.md), [API/acceptance map](docs/api-coverage.md), [migration mapping](docs/migration-mapping.md), [verified progress](docs/progress.md), and [operational gaps](docs/operational-readiness.md).

Task services, controllers, DTOs, queries and serializers are [grouped by responsibility](docs/task-services.md), with `tasks.service.ts` retained as the existing-task entry point.

## Verification

`npm run typecheck`, `npm run lint`, `npm run build`, `npm test`, `npm run test:integration`, `npm run api:check`, `npm run serializers:check`, `npm run format:check`.

Integration tests create fresh PostgreSQL containers. The worker test also creates Redis. They never use an ambient/default application database. Build before integration tests: compiled Express/worker tests deliberately exercise emitted decorator metadata and runtime wiring. A Docker daemon is required. No provider email or S3 calls occur in these tests; storage-bound tests use in-memory adapters.

The route inventory matches all 120 current APIs; four import APIs are deliberately removed. Matching routes and published schemas is not proof of every endpoint's runtime parity. See progress for exact behavioral and compiled HTTP evidence and limits.
