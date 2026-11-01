# Swagger maintenance

The running API serves Swagger UI at `/api/docs` and its OpenAPI document at `/api/docs-json`. `src/main.ts` loads `src/common/http/contracts/openapi.json`, which the build copies into `dist`. Rebuild and restart a running API to load a changed contract; an already running process retains its startup document.

## Where each part comes from

- `scripts/preserve-api-contract.mjs` discovers the actual controllers and checks all 120 operation identities and route shapes against the reviewed baseline. It rejects missing, removed, duplicate or mismatched operations.
- `scripts/openapi-request-schemas.mjs` follows DTO inheritance, mapped partial updates, nested DTOs, aliases, arrays, validation constraints, null/omission guards and constructor defaults. Request models use the `Request` prefix so they cannot replace reviewed response models.
- `scripts/openapi-controller-contracts.mjs` updates body/query/path definitions, current feature groups, summaries and session-guard authentication. Wizard JSON and multipart payloads use the same task submission DTO; change-request multipart payloads use their validated message DTO. Binary upload definitions remain explicit.
- `docs/api-contract-baseline.json` owns reviewed response shapes, stable operation IDs and explicit binary/SSE/manual boundaries. Validated rich task descriptions retain their reviewed JSON structure. Response schemas also drive the default-excluded HTTP privacy mapper, so request generation must not infer new response fields from entities or services.

## Commands

`npm run api:export` refreshes both `docs/openapi.json` and `src/common/http/contracts/openapi.json`. `npm run api:check` regenerates in memory and checks both copies, including DTO bodies and operation metadata. It does not only compare route counts.

`npm run build` regenerates Swagger before compilation and asset copying. `npm run start:dev` refreshes the contract before starting the watcher. During an existing watch session, run `npm run api:export` after editing controllers or DTOs so the next application restart loads the current document.

After deliberately changing reviewed response contracts, run `npm run serializers:generate`, `npm run serializers:check` and the compiled HTTP privacy/contract tests. Adding an endpoint still requires an explicit reviewed response policy. Business rules such as project permissions, valid source references and dependency cycles remain runtime validations.

## Regression coverage

`openapi-request-schemas.test.mjs` verifies inherited and overridden validators, constructor defaults, nested arrays and UUID items, nullable required inputs, mapped partial updates and detection of newly added fields/unsupported types. `swagger.integration.spec.ts` boots the compiled application on a disposable PostgreSQL database, checks that the actual JSON endpoint equals the generated document, inspects wizard/signup/query/authentication definitions and exercises documented validation through HTTP. Existing privacy tests verify the reviewed response mapper remains unchanged.

## Task input consistency

Wizard task/checklist durations are integers from 1 to 10,000; dependency lags are integers and may be negative. Standalone branches require at least one child checklist item, matching wizard branching. JSON wizard requests use the configured submission byte limit (2 MiB by default), matching multipart payload validation. Other JSON endpoints retain 100 KiB except the existing change-request base64 file endpoint (14 MiB including metadata).
