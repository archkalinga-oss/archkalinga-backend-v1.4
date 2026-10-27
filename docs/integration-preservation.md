# Integration and configuration audit for 1.4

Read-only source audit; no real `.env` values read, copied or printed. No external deliveries or application database connections performed.

## Existing integrations to preserve

- `src/file-storage/storage.ts`: AWS SDK v3 S3Client with default credential provider chain (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, optional session/provider credentials supplied externally), configured `S3_REGION`, optional `S3_ENDPOINT`, endpoint-driven path-style access, `S3_BUCKET`. Put uses `IfNoneMatch: '*'` to avoid overwriting object identity. Get streams authenticated backend content; Delete is compensation/cleanup, not a public bucket operation.
- `src/documents/operations/document-files.ts`: enforce 10 MiB/nonempty file; authorize before upload and reauthorize under identity/project locks before attachment insert; random project-scoped storage identity; persist SHA-256, content type, size and filename; compensate upload on failed SQL operation. Attachment access rechecks current document authority and returns 410 for tombstone.
- `src/file-storage/compensation.ts`: storage advisory transaction lock and live-reference check prevent deleting newly referenced object. Failed cleanup persists durable `STORAGE_CLEANUP` event; if SQL unavailable, writes mode-0600 local recovery record beneath `PACKAGE_CLEANUP_DIRECTORY` (default `.data/package-cleanup`). TypeORM port must retain this recovery behavior, not replace it with swallowed errors.
- `src/event-delivery/email.ts`: Resend integration (current dependency `resend` 6.34.1) and in-memory test adapter. Resend sends use event ID as provider idempotency key. 429/5xx are transient; other provider errors permanent. Provider defaults to test in development/test and resend in production, with key required for resend.
- `src/event-delivery/email-content.ts`: verification/reset/OTP/workspace/project invitation templates; token is entered at fixed same-origin frontend destination rather than embedded in URL. Workflow emails link to inbox without exposing domain content.
- `src/event-delivery/deliver-event.ts`: decrypt queued security secret only during delivery, recheck current token hash/expiry/account/session/invitation before send. Recheck current event authority before workflow email. Cleanup checks both document and change-request attachment references under object lock.
- `src/event-delivery/process-event.ts`: durable delivery row lock, bounded attempts, savepoint around delivery, stable event identity, sanitized failure code, exponential retry capped at one hour, permanent/exhausted parking. Port using caller transaction-scoped EntityManager and savepoints; no global repositories inside operation.
- `src/event-delivery/publisher.ts`: SKIP LOCKED leasing of due events, durable 60s claim and five-minute republish windows survive Redis loss. Queue failures reschedule with sanitized code. Internal batch 50 is worker throughput bound, not user-list pagination.
- `src/event-delivery/queue.ts`: BullMQ/Redis queue with stable event job IDs, retry/backoff and retained completed/failed bounds. New 1.4 queue name must differ from `archkalinga-v13-delivery`; use separate Redis namespace/DB or instance so 1.3 cannot consume 1.4 jobs.
- `src/worker.ts`: dedicated Nest context; queue concurrency 4, heartbeat, periodic durable publisher, safe shutdown, readiness checks and sanitized logs. Existing worker is not a stub and should be ported.
- `src/monitoring/monitoring.ts`: OpenTelemetry starts only with explicit OTLP endpoint; sanitize errors and propagate only traceparent/tracestate. Preserve observability, rename service/tracer defaults for 1.4.

## Database configuration pattern from 1.2

`src/config/db/db.config.ts` loads `.env`, prefers DATABASE_URL then DATABASE_PUBLIC_URL, accepts POSTGRES_HOST/PGHOST (including URL-shaped host recovery); split fields POSTGRES_PORT/PGPORT default 5432, POSTGRES_USER/PGUSER, POSTGRES_PASSWORD/PGPASSWORD, POSTGRES_DB/PGDATABASE; POSTGRES_POOL_SIZE default 20. Entity/migration globs switch TS/compiled JS. synchronize false, logging false. Preserve names and URL precedence, but require explicit 1.4 database identity; avoid copying 1.2 unusual URL SSL fallback blindly (it sets production false and nonproduction rejectUnauthorized false). Expose deliberate SSL setting with documented safe behavior. ESM must use import.meta.url rather than __filename.

Recommended defaults: POSTGRES_HOST=127.0.0.1, POSTGRES_PORT=5432, POSTGRES_DB=archkalinga_v14, API PORT=7014; URL absent unless operator supplies it. Tests must ignore ambient app DB configuration and construct DataSource from freshly started PostgreSQL container identity. Never infer test safety from NODE_ENV alone.

## Placeholder-only .env.example proposal

```dotenv
NODE_ENV=development
PORT=7014
HOST=127.0.0.1
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5432
POSTGRES_USER=replace-with-local-user
POSTGRES_PASSWORD=replace-with-local-password
POSTGRES_DB=archkalinga_v14
POSTGRES_POOL_SIZE=20
# DATABASE_URL=postgresql://replace-user:replace-password@127.0.0.1:5432/archkalinga_v14
# DATABASE_PUBLIC_URL=
REDIS_URL=redis://127.0.0.1:6384/0
JWT_SECRET=replace-with-at-least-32-random-characters
JWT_ISSUER=archkalinga-v1.4
JWT_AUDIENCE=archkalinga-client
WEB_ORIGIN=http://localhost:3000
S3_BUCKET=replace-with-private-v14-bucket
S3_REGION=us-east-1
# S3_ENDPOINT=https://replace-with-storage-endpoint
# AWS_ACCESS_KEY_ID=replace-through-secure-configuration
# AWS_SECRET_ACCESS_KEY=replace-through-secure-configuration
# AWS_SESSION_TOKEN=replace-through-secure-configuration-if-needed
EMAIL_PROVIDER=test
# RESEND_API_KEY=replace-through-secure-configuration
EMAIL_FROM=notifications@example.test
PLATFORM_ADMIN_USER_IDS=
PACKAGE_CLEANUP_DIRECTORY=.data/package-cleanup
# OTEL_EXPORTER_OTLP_ENDPOINT=https://replace-with-collector
OTEL_SERVICE_NAME=archkalinga-v1.4
```

Applicable nonsecret settings can be carried once operator confirms intended 1.4 bucket/sender/origin. Real S3/email secrets remain pending secure approval; do not copy existing .env. Ignore `.env`, `.env.*` except `.env.example` and `.data/`. No real email send or bucket mutation is authorized by source audit.

## Positive REIMS structural reference

Inspected `src/local-leader/{controllers,dtos,entities,interfaces,services}/` with deliberate index exports and named service methods (`getCategories`, `createCategory`, `updateCategory`). `src/common/dtos/list-filter.dto.ts` defines page=1, limit=10, orderBy, sortOrder and search. Preserve familiar DTO/service/controller organization, but improve explicit max limit/allowlisted sortable columns/strict invalid input rather than copying its silent Math.max clamping or generic repository facade. Keep transaction-scoped managers, not injected global repositories, for ArchKalinga writes.

## Test isolation/runtime observation

Docker binary found `/opt/homebrew/bin/docker`; default Node `/Users/mutanganaedgar/.nvm/versions/node/v22.22.0/bin/node`; pnpm same Node installation. `docker info --format` failed with permission denied accessing `/Users/mutanganaedgar/.docker/run/docker.sock` in sandbox. This does not establish daemon is down; local-network/socket escalation is needed to verify disposable container access. Existing tests use testcontainers PostgreSQL `postgres:18-alpine`, and storage tests use a local S3rver with fake fixture credentials and container-returned connection URI. Reuse this isolated strategy and never fall back to ambient DATABASE_URL. No isolated integration tests were run in this audit.
