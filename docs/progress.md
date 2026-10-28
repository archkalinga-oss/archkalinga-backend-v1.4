# Verified progress — 27 October 2026

Implementation is staged as a separate ArchKalinga backend 1.4, using the requested NestJS Express, TypeORM/PostgreSQL, class-validator/class-transformer and XState stack. All four selected areas and necessary foundations are implemented. Imports/reporting/dashboard features are excluded.

## Final verification

Final complete run used Node 24.22.0, Nest 12.3.2, Express 5.3.0, TypeORM 0.3.31, XState 5.33.3, TypeScript 5.9.3 and Vitest 5.0.5. Compatible patched versions were selected from registry peer/engine metadata without force/legacy-peer-deps. The final installed lockfile audit reports zero vulnerabilities.

| Exact check                         | Result                                                                 |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `npm run typecheck`                 | Passed; strict TypeScript ESM                                          |
| `npm run lint`                      | Passed without warnings                                                |
| `npm run build`                     | Passed; SQL and API contract assets copied to emitted runtime          |
| `npm test`                          | 72 tests passed across 12 files                                        |
| `npm run test:integration`          | 66 tests passed across 16 files; final complete run 74.22s             |
| `npm run api:check`                 | Passed; 121 selected operations and current list query DTO contracts   |
| `npm run format:check`              | Passed after formatting final source/docs                              |
| `node scripts/audit-api-routes.mjs` | Source 125; retained 121; target 121; no missing/added routes          |
| Migration asset byte comparison     | All 9 SQL assets byte-identical to current 1.3 source                  |
| TypeScript AST diagnostic audit     | No explicit any keywords or ts-ignore/expect-error/nocheck suppression |
| `npm audit` / install audit         | Zero reported vulnerabilities after compatible updates                 |

Integration databases came only from freshly started PostgreSQL testcontainers; worker integration also started its own Redis container. No existing application database was accessed/migrated/reset. Tests were not skipped. Compiled API tests use actual emitted Nest metadata/Express wiring, validation, live sessions and source response schemas; storage operations use in-memory adapters and email uses the test adapter. The compiled worker test exercises PostgreSQL event intent → Redis queue → delivery → graceful shutdown without external providers.

## Behavioral evidence

- Verification, rotating refresh, reset and OTP challenges consume tokens once under concurrent attempts; reset revokes sessions; refresh replay revocation commits. Lockout, current-session and strict DTO cases pass.
- Workspace/project creation establishes memberships/defaults. Recipient-bound invitation acceptance deduplicates; role/offboarding/ownership authorization, stale revisions, disabled replay, concurrent handover/disable, late-write rollback, administrator/discovery/privacy/search cases pass.
- Task creation/assignment/checklist/dependency writes, audit/results/events and immutable scheduling runs are atomic. Invalid references roll back; identical concurrent creates deduplicate; changed retry content conflicts.
- Fileless submission and legitimate dual-role review pass. Concurrent conflicting decisions produce one winner. Current reportee authority, stale checks, immutable accepted attempts/evidence/review notes, reopen/ancestor decrease and branch counting once pass.
- Calendar/planning changes, dependency cycles and schedule restoration commit valid runs or preserve the previous successful pointer. Complete dependency graphs are not silently truncated by ordinary list pagination. Advisory warnings never disclose hidden predecessor identities.
- Specialist/reportee change-request authority, revision-round history, request approval leaving execution unchanged, concurrent decisions and reviewer/offboarding lock order pass.
- Document definition/file-version identity remains distinct. Evidence pins original definition/file versions; later revisions/tombstones do not rewrite it. Outsider/reference/concurrent revision/availability checks pass.
- Package JSON/multipart parsing, nested validation, references, branches/local dependencies, single final schedule run, retries, ambiguous upload compensation and late failure rollback pass.
- Source contracts are frozen for 14 compiled-flow response schemas covering task/list/workflow/history/documents/change requests. Matching all routes and retaining published schemas does not establish exhaustive runtime parity for every endpoint/filter/status/file path.

## Corrections found through runtime checks

The compiled workflow test exposed TypeORM UPDATE/DELETE RETURNING tuples; the shared query adapter now normalizes them and has a real-driver regression test. Response tests restored checklist history fields/nested evidence/notes and source task-list envelopes. PostgreSQL tests caught exact-date conversion and source dependency graph truncation. Review found a reviewer/offboarding lock-order hazard; targets now lock before the project with a deterministic concurrency regression. These were fixed before the final complete run.

## Readiness and remaining limits

Real S3/email credentials/configuration have not been copied or verified. Provider delivery, private storage policy and actual bucket operations, deployment/TLS/process supervision/backups/load/restore drills and optional OpenTelemetry tracing remain operational gaps, not claimed completed setup. See operational-readiness.md. No frontend/browser acceptance or populated existing-data migration was performed. A future populated adoption must verify historical request fingerprints/ledger mapping as described in migration-mapping.md; no legacy import feature was built.

No unresolved product ambiguity was used to add scope. New caller-controlled list limits/search/sort are documented; complete computation graphs keep their distinct fail-closed safety bounds. Relations disable eager loading/cascades. SQL constraints remain authoritative. The table/module map and manual API guide explain the concrete customization points.

## Source-safety incident

During parallel verification, one agent accidentally ran a build from the 1.3 directory. Its ignored build artifacts were regenerated. The 1.3 Git working tree remains clean; no tracked source changes, application database action, explicit service restart or deployment was performed. This breached the requested no-write boundary and was disclosed immediately. The ignored artifacts were not guessed/reset afterward. All subsequent builds and mutation commands were explicitly confined to the separate 1.4 staging directory and disposable test infrastructure.

The final target-directory clean-install/verification result is appended below after installation. No services were purchased or deployed.

## Final target installation

Installed into `/Users/mutanganaedgar/Downloads/Projects/archkalinga-backend-v1.4` after confirming the directory was still empty. Source/configuration example/tests/docs/lockfile were copied; dependencies were then installed there with a clean `npm ci` on Node 24.22.0 (460 packages; zero reported vulnerabilities). No real environment file was copied.

The final target passed typecheck, warning-free lint, build, all **72 unit tests**, API drift check and complete formatting check. Its own fresh-container complete integration/API/worker run then passed all **66 tests across 16 files in 45.56 seconds**. This independently verifies relocation, locked installation, emitted assets, native authentication dependency, compiled API wiring and compiled worker startup/shutdown. The earlier staging full run passed 66 tests in 74.22 seconds; the additional rich-text attribute compatibility regression brought unit coverage from 71 to 72 before the final target run.

Initialized a separate Git repository on `codex/backend-v1.4`; no commit/push was made. Verified `.env`, `node_modules` and `dist` are ignored, while `.env.example` is included. The real-provider and deployment gaps above remain pending. No running 1.4 service was left bound to an application port; verification used disposable infrastructure and shut it down.

## Local configuration follow-up — 27 October 2026

At the user's explicit request, copied the existing S3/email settings from 1.3 into an ignored mode-0600 `.env`, then copied the database and signing settings from 1.2. Database credentials/host/port are unchanged from 1.2; the selected database is separately `archkalinga_v14` on port 5432. Existing S3/email values were privately compared and preserved. No credential values or tokens were printed, and no credentials were regenerated.

Runtime and example configuration now use the 1.2 `SECRET_KEY` variable instead of `JWT_SECRET`. Existing 1.4 session/type/generation/issuer/audience protections remain; access lifetime stays 15 minutes. Local development accepts the existing non-empty 1.2 key; production retains a minimum of 32 characters. The compiled configuration and actual local sign/verify round trip passed, with a verified 900-second access token lifetime.

A read-only local connection attempt returned PostgreSQL 3D000: `archkalinga_v14` does not exist. No database creation, migration, application data change, provider email or bucket operation was performed. Configuration values are in place; database provisioning and provider verification remain pending. Current setup instructions are in configuration.md; earlier no-configuration notes above record the original handover state.

Typecheck, warning-free lint, build and all 74 unit tests passed after the variable/validation change. The full 66-case isolated integration/API/worker suite also passed with provider settings explicitly isolated (44.35 seconds). Integration configuration now supplies test-only email, signing and AWS settings plus a closed loopback storage endpoint by default so the newly configured real `.env` cannot enable provider operations during tests. The final default-command rerun (`npm run test:integration`, without shell provider overrides) passed all 66 tests across 16 files in 44.70 seconds. API-contract and full formatting checks also passed.

## Numeric identity, relations and default-excluded responses — 27 October 2026

Changed only 1.4 for this request. Read the actual REIMS base/user/role entity, DTO, service and serializer wiring as a reference; no REIMS, 1.3, frontend or existing application database was modified. Existing 1.4 uncommitted work and its environment configuration were retained.

Every one of the 41 entities now inherits generated integer `pkid` plus its unchanged unique public UUID `id`. Revision/timestamps remain feature-owned. Following composite references refined the final inventory to 117 stored relationship columns; they use numeric internal keys. The named relation owns writes; numeric readonly identifiers and UUID VirtualColumns map intentional reads without duplicate UUID foreign-key storage. Ordinary ORM relations target primary pkid, while reviewed SQL retains all composite tenant/ownership constraints. Public routes, DTOs, JWT/session identifiers, retry fingerprints, notification/storage references and immutable JSON keep UUIDs.

Services resolve authorized UUID entities with the same transaction manager and assign relations. Mutation criteria use explicit public-id objects or resolved internal predicates. Focused raw reads explicitly name 41 readonly UUID projections; their DML triggers reject writes. Canonical tables remain the only writable owners. No implicit join table, Active Record write, eager/cascade persistence or writable aggregate task progress was introduced.

Prepared migration 0010 performs ordered backfill, identity/PK/FK/composite/index/check/sequence/trigger conversion and readonly projections transactionally. The original nine SQL assets are byte-identical. Its populated fixture has rows in all 41 tables, including self/current-pointer cycles, invitations/sessions, accepted evidence, document versions, prior review rounds, calculation runs/results, receipts/audit/events/notifications. Before/after UUID projections and historical JSON compare unchanged. Tests prove generated later keys, foreign-tenant rejection, immutable identities/history, deferred guards and complete rollback after a late populated collision. `down` deliberately refuses destructive guessing; post-commit recovery requires the documented reviewed reverse mapping or backup.

**No migration was applied to existing application data.** Schema synchronization and startup migrations remain disabled. Code/schema rollout must be coordinated through the separately reviewed maintenance process. Existing-data compatibility is prepared/tested, not deployed or claimed proven against an uninspected real database.

Feature-local default-excluded serializers explicitly cover all selected JSON operations, plain/raw results, arrays and nested users. There are 141 reusable feature classes for 241 closed response shapes, with meaningful task/user/session/tree/board names, explicit exports and a genuinely shared UUID-only base. Unknown/internal/private fields default to exclusion; numeric/stringified internal public IDs fail closed. Intended auth tokens remain allowlisted. The actual ErrorFilter, HTTP mapper and SSE writer are wired; audit before/after/metadata/actor snapshots have explicit public vocabularies without rewriting old stored payloads. Rich text/document metadata/schedule snapshots remain deliberate public JSON slots; binary/SSE paths are documented exceptions.

The only selected contract-artifact correction removed an already unreachable dashboard response branch. Valid tree/board shapes and all 121 existing 1.4 routes remain. API route inventory compared the pre-change 1.4 snapshot: 121 retained before and after, zero added/missing. Compiled API tests now validate 18 frozen pre-change response schemas, including comments/create/list/edit and actual tree/board nested users as well as tasks/workflow/history/documents/change requests.

Verification: strict typecheck, warning-free lint, build, all **94 unit tests across 16 files**, API drift check and serializer generator drift check passed on Node 24.22.0. The full **73 PostgreSQL/integration/API/worker tests across 17 files** passed once before the final extra comment/view checks (57.83 seconds); the final complete rerun and formatting result are recorded below. The six populated migration tests are included in the full integration count. Worker/provider fixtures explicitly isolate credentials/endpoints, and no real provider operation occurred.

Runtime verification caught and fixed wrong same-target relation selection, unsupported virtual-column ordering and unhydrated post-save UUID fields. Comments now re-read before returning; UUID ordering remains explicit. Migration tests caught owner UUIDs that participate in pointer constraints and ensured they remain UUID identities. These are concrete corrected defects, not relaxed assertions or substituted source inspection.

Handoff: entity-dto-service-serializer-map.md; identity-relations-and-public-responses.md; serialization-navigation.md; key-conversion-inventory.json; numeric-identity-migration.md. Remaining limits are real dataset query/load benchmarking, real-data deployment/recovery rehearsal and existing provider/operational readiness gaps. No unresolved business-rule ambiguity required a public API or frontend change.

Final verification: the complete integration rerun passed **73 tests across 17 files in 52.93 seconds**, including the extended compiled HTTP assertions and all six populated migration cases. Full repository formatting also passed. The original nine SQL migration assets were rechecked byte-identical against the pre-change 1.4 snapshot. No migration was applied to existing application data.

## Relation-only entities and explicit response mapping — 27 October 2026

Applied only in backend 1.4, following the attached relation-centered convention. Read actual REIMS identity, User/Role relation, service resolution and serializer/interceptor code without modifying it. No 1.3, frontend, environment or existing application database changes.

Inventory: 117 mapped relationships across 40 relationship-owning entities, with 234 duplicate scalar declarations removed (numeric FK and UUID VirtualColumn). All 41 own pkid/id identities, 117 physical joins, nullable/deletion/target policies and existing SQL constraints remain. No @RelationId, alias getter, eager/cascade loading or alternate entity FK scalar was introduced. Notification.sourceEventId, ChecklistReviewNote.noteId and AuditEvent.resourceId remain justified non-FK scalar UUIDs; immutable JSON and public DTO/response identifiers remain boundary data.

Consumers use named relations with explicit identity/field selections, scoped nested criteria and the same transaction manager. Feature response/history mappers reconstruct established public UUID field names without dumping relations. Required loaded relations fail closed; nullable outputs retain null. Nullable join locks target base tables. Task creation/assignment/branch/dependency target identities are batched; inbox notifications/events and message attachments are batch-loaded with existing pagination/order/authorization retained. Existing history evidence/note queries remain as before.

The actual operation-ID registry/global default-excluded response mapper remains authoritative for all selected JSON shapes. New tests verify all computed TypeORM mappings without connecting, absence of scalar properties including inherited metadata, poisoned scalar shadows ignored, private/new/circular nested user fields excluded, cyclic authored JSON rejected, and notification relation authorization/pagination/nulls. Existing UUID contract and compiled HTTP checks will be rerun with the final shared build.

No new migration is needed. Existing prepared numeric migration 0010 remains unchanged and unapplied to existing application data. Original SQL 1–9 were rechecked byte-identical. Populated migration/rollback verification continues only in fresh disposable containers. Current handoff and full before/after example: relation-centered-refactor.md; complete mapping: relation-centered-entity-inventory.md. Final exact verification results follow below.

Final verification on Node 24.22.0: **101 unit tests across 18 files passed** (913 ms); **77 PostgreSQL/integration/API/worker tests across 18 files passed** (57.59 seconds). Strict typecheck, warning-free lint, build, formatting, API baseline check (121 retained operations) and serializer drift check (241 shapes / 141 classes) passed. The full integration rerun used the final compiled build after correcting document definition hydration and mapped ordering under joined pagination. The earlier concurrent full run exposed those document-list paths; both focused compiled checks and the final complete suite now pass. No tests were skipped in the final runs.

Remaining verification limits: real existing-data deployment/recovery rehearsal and production-sized query/load benchmarking were not performed; provider and operational readiness remain separately documented. No existing application data was migrated, reset or modified, and no deployment or provider operation occurred.

## TypeScript relative extension rewriting — 27 October 2026

Enabled `rewriteRelativeImportExtensions` under the existing strict NodeNext ESM configuration. The users/constants index now re-exports `.ts` source paths; the compiled index was checked and contains `.js` paths. Existing `.js` source specifiers remain supported.

Verification: typecheck and build passed; 101 unit/HTTP tests and 77 disposable PostgreSQL integration/API/worker tests passed. API contract check (121 operations) and serializer drift check (241 shapes / 141 serializers) passed. Changed configuration/index formatting passed. Lint exited successfully with an existing empty-file warning for src/users/constants/success.ts. Initial sandbox HTTP tests could not bind ports; the authorized rerun passed. No existing database or provider operations were performed.

## Automatic blank-line spacing — 27 October 2026

`npm run format` now runs Prettier followed by a TypeScript-parser-based spacing pass that adds blank lines after imports, between top-level declarations and between class methods/constructors/accessors. Consecutive imports stay grouped; comments and decorators stay with their declarations. `format:check` also checks this policy. The serializer generator uses the same spacing helper so generated output stays consistent. Applied spacing to 286 source/test/script files without changing business logic.

Verification: format/check, strict typecheck, build, API contract check and serializer drift check passed. All 101 unit/HTTP tests passed. Spacing smoke checks covered import grouping, comments/decorators, method separation and idempotence. Lint exited successfully with the existing empty success.ts warning. Final disposable integration test result follows.

Final integration verification: all 77 disposable PostgreSQL/integration/API/worker tests passed across 18 files (63.18 seconds). No existing application database, real provider or deployment operation occurred.

## Development startup command — 27 October 2026

Added `npm run start:dev` using Node watch mode and a small child-process runner. It compiles with the existing build tsconfig, copies runtime assets and starts the compiled API with `.env` loading. Source/configuration/environment/runner edits rebuild and restart; failed compilation prevents API startup. SIGINT/SIGTERM propagate to the active compiler/API child. No dependency or migration behavior changed. README includes usage and service prerequisites.

Verification: typecheck, build and runner syntax check passed. On Node 24.22.0, an isolated fake-compiler/API smoke test passed startup, source-change restart and child shutdown without database/provider access. Initial sandbox watching failed with EMFILE; the authorized filesystem-watch rerun passed. Lint exited successfully with the existing empty success.ts warning. Real API/database connectivity was not exercised for this command change; prior application-suite results remain recorded above.

## Standard Nest development startup — 27 October 2026

Replaced the custom development runner with `nest start --watch` and installed @nestjs/cli 12.0.11 (lockfile updated; npm audit reported zero vulnerabilities). Added nest-cli.json with the existing tsc build configuration and watched SQL/contract assets. Removed scripts/start-dev.mjs. Restored default Nest startup logging so module/route/bootstrap progress is visible. README now documents normal Nest watch usage and environment restart behavior. This supersedes the previous development-runner implementation.

Verified the real Nest CLI on Node 24.22.0 with a temporary harmless entry point: initial compilation/startup and source-edit incremental compilation/restart both passed with zero TypeScript errors. Verified runtime assets were copied, stopped the watcher and removed the probe. No real API/database/provider connection or migration was performed. Initial hidden probe filename was excluded by the source glob; the normal filename probe passed. Application suite results above predate this CLI/logging-only change.

## Nest extensionless bootstrap fix — 27 October 2026

Nest CLI launches `dist/main` without a `.js` suffix. The old direct-entry guard compared that path literally with the `main.js` module URL, skipped bootstrap and exited successfully. Resolve the launched file with Node's module resolver before comparing URLs, preserving safe imports of createApplication. Added compiled subprocess regressions for both extensionless/explicit-js startup and factory-only import; deliberately missing SECRET_KEY proves bootstrap runs before any connection can occur. Earlier harmless probe verified Nest watching but did not exercise this production entry guard.

Verification: all three new startup regressions passed on Node 24.22.0; unit/HTTP total 103 passed, 1 failed (existing email DTO now trims surrounding whitespace while users-dtos.spec.ts expects rejection). Left that separate DTO behavior untouched. Typecheck, build, API contract and serializer checks passed. Lint exited successfully with existing empty success.ts warning. No application database/provider startup or integration rerun was performed for this entry-point fix.

## Six-digit account verification — 28 October 2026

Changed signup/resend email verification and password recovery to cryptographically generated six-digit codes, matching the existing login OTP format. Verification/reset now require email plus the existing token string field, with deliberately updated selected/OpenAPI request contracts. Codes expire in 10 minutes, remain hashed/encrypted for storage/delivery, and are consumed atomically with history/session revocation. Email-scoped locked queries prevent cross-account selection when codes collide. Wrong-code failures commit the existing durable account attempt counter; five attempts invalidate both account codes and apply the existing account lockout. Session/JWT/CSRF and invitation formats remain unchanged. No schema or existing application database operation.

Verification: Node 24.22.0 typecheck, build, lint (existing empty success.ts and unused Req warnings), API check (121 operations), serializer generate/check (241 shapes / 141 classes) passed. The sandbox prevented local HTTP binding and Docker access; escalated tests ran successfully except the pre-existing whitespace-email DTO assertion: 105 passed, 1 failed. New code generation/DTO tests and all four compiled HTTP privacy tests passed. Disposable integration result follows.

Final disposable PostgreSQL/integration/API/worker run: **78 tests across 18 files passed** (57.21 seconds), including concurrent account-code consumption/reset session revocation, wrong-account rejection, expiry and durable five-attempt invalidation. Changed-file formatting and git diff whitespace checks passed. No real email/storage provider action, deployment or existing application database operation occurred.
