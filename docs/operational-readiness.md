# Operational readiness

Functional implementation and isolated verification are separate from a configured deployment.

- **Local configuration copied:** at the user's explicit request, S3/email settings were copied from 1.3 and database/signing settings from 1.2 into an ignored `.env` with mode `0600`. Values were compared privately and never logged. Runtime uses `POSTGRES_*` and `SECRET_KEY`; no credentials were regenerated. Local configuration parsing and JWT signing/verification pass. A read-only connection attempt confirmed the separate `archkalinga_v14` database is not yet created (PostgreSQL `3D000`); no database creation or migrations were performed. Real S3/email provider connectivity and private policies remain unverified.
- **Private storage pending:** S3 put/get/remove adapters and immutable storage identity/cleanup compensation are implemented. Tests use memory adapters and SQL reference checks. Bucket policies, encryption/lifecycle, provider credentials, real upload/download/delete, unavailable-object behavior against the provider and backup restoration were not exercised. Do not mutate bucket objects without authorization.
- **Real email pending:** Resend adapter, encrypted queued recovery/verification/OTP tokens, current eligibility checks, idempotency keys and safe retry/parking are preserved. Tests use the in-memory adapter. Verified sender/domain, deliverability, provider idempotency and real email delivery are unverified. Test email mode is not deployable email delivery.
- **Deployment pending:** no deployment, live migration, copied application data or running-service restart was performed. Configure TLS, proxy/cookie/origin policy, process supervision, backups, restore drills, worker/database/Redis monitoring, retention and capacity/load testing separately.
- **Observability:** durable event state, health endpoints and v14 Redis worker heartbeat exist. Optional source OpenTelemetry tracing/exporters were identified but not ported; distributed tracing is a remaining operational integration gap.
- **Contract limit:** all 121 selected routes are mapped and core compiled flows validate 14 inherited response schemas. This is not exhaustive runtime parity for every response/status/filter/content path. Source inspection and generated docs are not substituted for runtime tests.

Any future existing-data rollout requires the separately reviewed adoption plan in migration-mapping.md. Existing database access is not authorized by a matching database name.

## Numeric identity rollout boundary

Current entities/services require the converted numeric-key schema. Migration 0010 is prepared and tested against populated disposable fixtures only; it has not been applied to existing application data. Preserve the documented backup/maintenance/recovery process and matching code/schema deployment. The public API remains UUID-based, with actual default-excluded serializer mapping; no frontend change is required. Real providers and existing environment credentials were left unchanged during this update.
