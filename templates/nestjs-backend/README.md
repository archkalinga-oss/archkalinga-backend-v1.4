# Generic NestJS backend architecture template

Use this as a copyable project standard for a new backend. Replace example resources with ordinary business names. This is an architecture and code-pattern template, not a runnable starter or an instruction to migrate the source application. Its conventions are distilled from this repository; its table count, product areas and historical migrations are not generic requirements.

## Stack

- NestJS with the Express adapter, TypeORM and PostgreSQL.
- Strict TypeScript ESM with NodeNext resolution and explicit `.js` import paths.
- `class-validator` and `class-transformer` class DTOs; explicit response serializer classes.
- XState for workflows with meaningful states, transitions and guards.
- OpenAPI for reviewed request/response contracts; Vitest, Supertest and Testcontainers for verification.
- Add BullMQ/Redis, S3-compatible storage and email adapters only when the product needs them. Keep these behind focused capability interfaces.

Choose compatible, pinned dependency versions and a supported Node runtime when instantiating the template. Commit the lockfile. The source repository's manifest is a reference, not a permanent version prescription.

## Module structure and responsibilities

```text
src/
  common/
    entities/base.entity.ts
    http/
    concurrency/
    request-deduplication/
  database/
    data-source.ts
    migrations/
  resources/
    resources.module.ts
    controllers/
    dtos/
    entities/
    interfaces/
    queries/
    rules/
    serializers/
    services/
    workflows/
test/
```

Keep a modular monolith unless independent deployment has a concrete justification. Features own their entities, operations, queries and serializers. Common code owns genuinely shared infrastructure. Split growing features by business responsibility within these folders.

Controllers validate HTTP inputs, receive the authenticated actor and invoke named business actions. Services coordinate transactions and capabilities. Queries load explicit data through the provided EntityManager. Pure rules receive facts and return decisions without HTTP or database dependencies. XState models transitions; persistence services apply the allowed transition atomically. Avoid universal CRUD controllers, generic service inheritance, unnecessary repository wrappers and a command bus for every method.

One entity/table per file, including explicit join entities. One named interface per file in `interfaces/`. Use intentional exports and avoid circular module dependencies. Prefer functions of 10–40 lines and review functions over 60. Review controllers over 180 lines, handlers over 250, rules/queries over 300 and other production files over 350; split by responsibility rather than arbitrary line counts.

## Mandatory base entity

Every application entity, including join, history and delivery-intent entities, extends this base. Do not decorate the abstract base with `@Entity` or create a base table. TypeORM's own migration metadata is infrastructure, not an application entity.

```ts
import {
  Column,
  CreateDateColumn,
  Generated,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export abstract class BaseEntity {
  @PrimaryGeneratedColumn({ type: 'integer' })
  readonly pkid!: number;

  @Column({ type: 'uuid', unique: true })
  @Generated('uuid')
  readonly id!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  readonly created!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  readonly updated!: Date;
}
```

`pkid` is the internal numeric primary key. `id` is the immutable public UUID used in routes, DTOs, tokens and snapshots. `created` and `updated` are UTC instants, serialized deliberately as ISO strings. TypeORM's update timestamp is not an audit trail, revision counter or concurrency mechanism. Immutable history rows must never be edited despite inheriting `updated`.

Use a separate explicit integer revision for optimistic concurrency where needed. Never accept base identity/timestamp fields from write DTOs. Size the integer identity for expected volume; if bigint becomes necessary, deliberately address JavaScript precision and driver string handling.

The current source application uses `NumericEntity` with `id`/`pkid` and feature-specific timestamps. The four-field base above is for new projects. Adopting it in an existing application requires a separate reviewed column/backfill/migration plan; do not add inherited timestamp columns blindly.

## TypeORM persistence: no raw SQL in application code

Use transaction-scoped TypeORM repositories, find options, relation selections and QueryBuilder entity operations. Do not use `manager.query`, `repository.query`, `dataSource.query`, `QueryRunner.query`, SQL-tag helpers or handwritten SELECT/INSERT/UPDATE/DELETE statements in runtime services, controllers, queries or workers. Do not hide SQL in helper functions or interpolate identifiers, filters or sort expressions from requests. QueryBuilder conditions use fixed, reviewed expressions and bound parameters; public sort/filter names map to an allowlist.

Schema migrations are the explicit exception: use TypeORM schema APIs where sufficient and reviewed SQL for database constraints, triggers or schema features those APIs cannot express. Keep migration SQL out of runtime business logic. Preserve historical migration assets. If a runtime requirement cannot be expressed safely through TypeORM, stop and make an explicit architecture decision rather than quietly bypassing this rule.

Set `synchronize: false`, `dropSchema: false` and `migrationsRun: false` in application configuration. Run reviewed migrations as a separate authorized operation. Verify upgrade, populated backfill and rollback on fresh Testcontainers databases only.

Each relationship has one named relation with `@JoinColumn`; do not duplicate it as a scalar foreign-key property, `@RelationId`, VirtualColumn or alias getter. Resolve authorized UUID entities in the active transaction, then assign the named relation. Select required related `id`/`pkid` fields explicitly. Avoid eager/lazy loading and N+1 reads; batch relation loads and paginate bounded collections.

When mutating by public identity, use `{ id: publicUuid }` criteria. Passing a primitive UUID to update/delete invokes primary-key semantics even though the primary key is numeric. Do not spread DTOs into entities or permit clients to choose ownership relations.

## Transactions, authorization and concurrency

The outer business action owns `dataSource.transaction`. Pass its EntityManager into every participating query, authorization check, mutation, history write, saved request result and delivery-intent write. Inside it, use `manager.getRepository(Entity)` rather than an injected global repository. Helpers must not start independent transactions or fall back to the global manager.

1. Validate request shape and authenticate the actor.
2. Enter the transaction; acquire identity locks in a deterministic sorted order before aggregate locks. Use the same lock protocol in every action and worker.
3. Load the target and verify current tenant scope, membership and action permission using the same manager. A UUID is not authorization.
4. For retryable actions, check a scoped idempotency key and canonical payload fingerprint. Replay a saved result only after current authorization succeeds; reject changed-payload key reuse. Return historical receipt/current state separately when that distinction matters.
5. For a fresh action, enforce expected revision and pure workflow/invariant rules. Protect concurrent writes with appropriate row locks or an atomic revision predicate and check the affected-row count.
6. Write the domain change, immutable history, saved result and durable delivery intent together, then commit.

Enforce uniqueness, nullability, checks and tenant-safe composite constraints in the database as well as application rules. Lock ordering prevents avoidable deadlocks; bounded deadlock/serialization retries restart the whole transaction and recheck authorization. Retry only classified transient failures. A unique constraint plus same-key concurrency tests must prove idempotency under races.

Network delivery happens after commit through a durable outbox worker with bounded retry/backoff and deduplication. Queues are delivery mechanisms, not the only record of intent. Never send email or upload bytes while holding database locks. If upload staging must precede the transaction, preallocate storage keys and provide compensation and cleanup for failed/unreferenced uploads. Do not claim external side effects share database atomicity.

## DTOs and HTTP boundaries

Use explicit class DTOs and a global ValidationPipe with `transform: true`, `whitelist: true` and `forbidNonWhitelisted: true`. Validate route UUIDs and nested objects (`@ValidateNested` plus `@Type`). Bound string lengths, arrays, uploads and pagination. Convert numbers and booleans explicitly; do not rely on implicit truthiness. Specify omitted versus null semantics for PATCH and omitted versus empty semantics for replacement lists.

Keep request DTOs separate from entities and response serializers. Put business permission checks in the transaction; guards alone cannot protect against changing access. Give controller/service methods action names. Return stable, allowlisted error codes/details without database internals. Document authentication, validation, conflicts, retry keys, revisions and pagination in OpenAPI.

## Serializers: default exclusion and explicit mapping

Every JSON endpoint has an explicit response policy and feature-local serializer. Exclude everything by default and expose reviewed public fields only. Never serialize an entity directly. Mapping must run on plain objects, arrays, nested objects, authentication responses and errors. Preserve intentional auth tokens only on their designated endpoints. Nested objects require their own serializers and `@Type`; never expose an entire related user.

```ts
import {
  Exclude,
  Expose,
  instanceToPlain,
  plainToInstance,
} from 'class-transformer';

@Exclude()
export class ResourceSerializer {
  @Expose() id!: string;
  @Expose() name!: string;
  @Expose() created!: string;
  @Expose() updated!: string;
}

// The transaction-scoped query returns explicitly selected fields.
// Invoke this mapper through the registered response policy.
export function serializeResource(resource: {
  id: string;
  name: string;
  created: Date;
  updated: Date;
}): Record<string, unknown> {
  const response = plainToInstance(
    ResourceSerializer,
    {
      id: resource.id,
      name: resource.name,
      created: resource.created.toISOString(),
      updated: resource.updated.toISOString(),
    },
    { excludeExtraneousValues: true },
  );
  return instanceToPlain(response, { strategy: 'excludeAll' });
}
```

Exclusion alone does not validate UUIDs or response completeness. Add runtime response schema validation or equivalent tested mapper assertions to reject numeric public identities and malformed shapes. Never expose `pkid`, credential hashes, storage secrets or private relations. Test deliberately injected private fields on root, array and nested results through the compiled HTTP server. A global ClassSerializerInterceptor alone does not prove plain query results follow the intended policy.

Use an explicit guarded binary writer for downloads and an explicit guarded serializer/writer for SSE; these do not bypass authorization or privacy. In projects adopting this repository's contract tooling, run `serializers:generate` after deliberate contract changes and `serializers:check` to detect drift. Those commands require porting the generator, reviewed schemas and response registry; they are not built-in NestJS features.

## Security and operations

Validate configuration at startup and keep secrets out of source, examples, snapshots, logs and commits. Use parameterized ORM queries, least-privilege database credentials, strong password hashing, short-lived authentication credentials, explicit token validation, restrictive CORS, secure cookie settings and CSRF protection appropriate to cookie authentication. Apply request-size limits, rate limits and security headers. Verify resource scope on every action, including downloads, SSE, workers and retries.

Log structured request/correlation IDs and safe operational errors; redact tokens, passwords and private payloads. Add health/readiness checks, graceful shutdown and worker failure visibility. Use UTC instants and explicit business timezones for calendar rules. Derive computed business state rather than introducing independently writable copies. Keep historical snapshots immutable and distinguish them from current related records.

Use environment-specific adapters and deterministic test doubles. Real provider configuration uses the user's secure approval flow; never send provider tests, mutate storage, deploy or run existing-database migrations without authorization.

## Definition of done

- Typecheck, lint and build pass without `any`, suppressed diagnostics or ignored failures.
- Unit tests exercise meaningful rules and workflow transitions; avoid tests that merely mirror code.
- Integration/API tests use only Testcontainers-created disposable databases, never an assumed-safe database name suffix. Cover tenant/permission denial, revoked access on replay, stale revisions, changed-payload keys, late rollback, real PostgreSQL races and exact history/outbox counts.
- Compiled HTTP tests prove validation, actual serializer mapping and private-field exclusion for root/nested/array/plain responses, including errors and auth boundaries.
- Review and check OpenAPI, response policies and serializer generation when present. Verify migrations against populated disposable data when schema changes.
- Record exact commands, results and unverified gaps. Do not present an architecture guide or unexecuted example as a tested runnable starter.

## Copyable project instruction

> Build a generic modular NestJS Express backend with strict TypeScript ESM, TypeORM, PostgreSQL, class-validator/class-transformer DTO classes and XState for meaningful workflows. Follow this template. Every application entity extends BaseEntity with internal generated integer pkid, immutable unique public UUID id, created and updated timestamps. Use named relations only and UUID public contracts. Use TypeORM persistence without runtime raw SQL. Keep schema migrations explicit and synchronization disabled. Pass the active EntityManager through all transactional work. Enforce current authorization, concurrency, retry deduplication and atomic history/delivery intent. Register default-excluded feature serializers and prove actual HTTP privacy. Keep rules pure and business actions explicit. Verify behavior, rollback and concurrency using disposable Testcontainers databases. Report actual verification and gaps. Choose product scope and table count from the new project's requirements.
