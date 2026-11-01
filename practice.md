# Daily NestJS practice: six skills

This is a repeatable practice plan for a developer who already knows how to build software and wants to become comfortable writing NestJS infrastructure personally. You do not need AI to complete the exercises. Try each one yourself, check the behavior, then read the hints near the end.

**Practice all six skills every day:** custom decorators, guards, pipes, interceptors, custom providers/modules, and writing tests. Change the difficulty or example as you improve; do not replace the daily six with one topic.

## Where each skill belongs

For a typical HTTP request, Nest runs middleware → guards → the incoming side of interceptors → pipes → controller → service → the returning side of interceptors → response. Exception filters handle unhandled errors. Interceptors wrap the handler and can observe success or failure. A guard runs before parameter pipes: do not assume a route UUID has already been validated when a guard reads it.

Decorators describe a class, method or parameter. A custom parameter decorator can extract a value from the request; a metadata decorator supplies information another component, such as a guard, reads. Decorators themselves are not another authentication stage.

Providers are objects Nest constructs and injects. Modules register providers, expose selected providers through `exports`, and consume another module through `imports`. They support the request flow rather than forming a separate request stage.

| Skill | Question it answers | Useful example |
| --- | --- | --- |
| Custom decorator | How can a controller express intent clearly? | `@CurrentActor()` instead of repeating request extraction |
| Guard | May this request reach the handler? | Require a valid session or project membership |
| Pipe | Is this input valid, and what typed value should the handler receive? | Parse and validate pagination |
| Interceptor | What behavior should wrap the handler or shape its result? | Measure duration or map an approved public response |
| Provider/module | Who creates this dependency, and where is it available? | Inject a fake email sender in a test |
| Writing tests | What evidence proves the behavior and protects it from regression? | Test authorization, validation and failed writes |

## Use the current project as your reading guide

These are source anchors, not instructions to change production code:

- `src/users/guards/session.guard.ts`: `SessionGuard` verifies the access token and current account/session, then sets `request.userId` and `request.actor`.
- `src/users/interfaces/authenticated-request.ts` and `src/users/interfaces/actor-context.ts`: the authenticated request and actor shapes. The actor contains public user/session UUIDs, not the internal numeric primary key.
- `src/workspaces/controllers/workspaces.controller.ts`: a controller guarded by `SessionGuard`; methods currently extract the authenticated request with `@Req()`.
- `src/workspaces/queries/access.ts`: real workspace membership and permission checks. `src/tasks/queries/shared/access.ts` contains `hasPermission` and project access checks.
- `src/workspaces/dtos/workspace.dto.ts`: `PageDto`, class-validator constraints, explicit number conversion and role permission names.
- `src/main.ts`: global `ValidationPipe`, `PublicResponseInterceptor`, error filter and Swagger setup.
- `src/common/serializers/public-response.interceptor.ts`: wraps handler output and requires a registered response policy. `serialize-response.ts` performs the actual mapping.
- `src/users/users.module.ts`: controllers, providers and intentional exports. `src/database/database.module.ts`: an existing global class provider.
- `src/common/background-jobs/interfaces/email-adapter.ts` and `src/common/background-jobs/email.ts`: the email interface, in-memory test adapter and real adapter. The current worker chooses its adapter through a factory; this is not already a Nest injection-token example.
- `src/file-storage/storage.ts`: real storage boundary to understand before designing a fake. Do not invoke it during practice.

## Practice boundary and daily routine

Use an isolated exercise folder or separate practice checkout. A suggested scratch layout is `test/practice/`, with folders `decorators/`, `guards/`, `pipes/`, `interceptors/`, `providers/`, `testing/`, and `interfaces/`. These are suggestions, not folders this document creates. Keep one named interface per file and use `.js` suffixes on local TypeScript imports, as this repository uses NodeNext ESM.

For daily unit and fake-only HTTP practice, do not import `AppModule`, `DatabaseModule`, the real worker or the real storage/email implementations. Build a small `TestingModule` with fake dependencies. Do not load `.env`, connect to the running database, send email, write S3 objects or use real tokens. A fake actor exists only inside isolated tests, never as an authentication bypass in the application.

Every day:

1. Choose one difficulty level below and complete **all six** exercises.
2. Before writing each exercise, state its responsibility in one sentence.
3. Write one success case and one rejection/failure case yourself.
4. Run the focused isolated tests and explain the result in your own words.
5. Record one thing you can now implement without help. On the next day, rebuild the small example from memory before reading yesterday's version.

A reasonable starting budget is 10–15 minutes per skill plus a short review. Taking longer is fine. Correctness and understanding matter more than speed.

## 1. Custom decorators

**Purpose:** make repeated controller intent explicit. Extracting the current actor is useful; looking up membership or trusting a client-supplied actor is not the decorator's job.

### Exercises — try before reading hints

- First level: implement `@CurrentActor()` with `createParamDecorator`. Read the `actor` attached by an earlier authentication guard. Do not return the entire request or user entity.
- Next level: implement `@RequirePermissions('tasks.create')` as a metadata decorator. It only records required permission names; your guard will enforce them.
- Later level: decide and test whether method metadata overrides or combines with controller metadata. Document the choice rather than relying on accidental behavior.

**Checks:** a fixture actor is returned unchanged; missing authentication context is rejected; permission metadata is readable from the decorated handler. Prove that adding metadata alone does not authorize a request.

**Explain aloud:** Why does `@CurrentActor()` not replace `SessionGuard`?

## 2. Guards

**Purpose:** decide whether a request may proceed. Authentication establishes identity; authorization checks that identity against the requested resource.

### Exercises

- First level: build a practice membership guard that uses an injected fake membership reader. A signed-in actor who belongs to project A may enter A, but not project B.
- Next level: read the permission metadata from exercise 1 and require every listed permission. Use the project's established wildcard behavior only if your exercise explicitly supports it.
- Later level: test inactive membership, a missing project and a malformed route UUID. A guard sees raw parameters before pipes, so define its validation/error behavior deliberately.

**Checks:** no actor → 401; authenticated nonmember → 403 (or the project's deliberately chosen nondisclosure policy); valid member with required permission → allowed; valid member without it → rejected; handler is not called after rejection. Include a cross-project case, not only a happy path.

**Project caution:** the real services check permissions and ownership inside transactions. A guard is an early request gate; moving those checks out of a write transaction can introduce a race. Do not remove the service checks as a practice shortcut.

**Explain aloud:** Which authorization fact might change between the guard and a database write?

## 3. Pipes

**Purpose:** turn raw input into a validated value before the controller uses it. Pipes fit input parsing and validation, not permission decisions.

### Exercises

- First level: create a pagination pipe for a single query value: missing limit → 20, a valid integer from 1 to 100 → that number, everything else → 400.
- Next level: support a pagination object with `offset` and `limit`; define defaults, bounds and unknown-field handling. Compare the responsibilities with the existing DTO/global ValidationPipe instead of validating the same rule twice without a reason.
- Later level: add an explicit sort allowlist. Never pass arbitrary client text into a SQL column expression.

**Checks:** missing, `"25"`, `"0"`, `"101"`, `"1.5"`, `"abc"`, `""`, arrays and repeated query values. Decide whether whitespace and a leading plus sign are accepted. Avoid `parseInt('10abc')` silently becoming 10.

**Explain aloud:** When would the existing `PageDto` be enough without a custom pipe?

## 4. Interceptors

**Purpose:** wrap an operation before/after its handler, or transform an approved response. Useful for timing and consistent serialization; do not hide domain decisions here.

### Exercises

- First level: implement a timing interceptor with an injected fake clock and duration recorder. Record elapsed duration on both success and error; preserve the original error.
- Next level: write a small allowlist mapper for a practice public user response. Include only public UUID `id` and `displayName`, even when the source object contains extra properties.
- Later level: test arrays and nested objects. Compare your mapper with `PublicResponseInterceptor` and explain why a shallow object spread is not a safe serializer.

**Checks:** handler result is preserved for timing; failure is propagated; duration is recorded for success and failure; numeric `pkid`, password hashes, tokens and private relations never appear in serialization output. Use fake strings, never real secrets. Do not log request bodies or authorization headers.

**Project caution:** the application already requires an explicit response policy keyed by operation ID. Do not add a blanket response envelope or replace the global serializer as an exercise. Binary/SSE responses have different handling.

**Explain aloud:** Why can an interceptor observe an error yet still let the error filter produce the response?

## 5. Custom providers and modules

**Purpose:** separate a dependency's contract from how it is constructed. This makes services easier to understand and test without contacting infrastructure.

### Exercises

- First level: define a small email-sender interface in its own file and a named runtime token such as `PRACTICE_EMAIL_SENDER`. Register an in-memory fake using `useValue`; inject it with `@Inject(token)` into a practice notification service.
- Next level: put the provider and service in a practice module. Export only what another practice module needs. Import that module into the consumer and test dependency resolution.
- Later level: replace the fake with `overrideProvider(token).useValue(otherFake)` in a test. Then try a `useFactory` provider with explicit dependencies, still using fakes. Compare with `useClass` and explain which construction choice you need.

**Checks:** the consumer receives the registered fake; one call produces one recorded fake message; a throwing fake causes the expected error; overriding the provider changes the dependency; removing the required export/import gives a dependency-resolution failure you can explain.

**Project caution:** a TypeScript interface disappears at runtime and cannot itself be the injection token. Do not register the real Resend or S3 implementation in practice tests. An in-memory fake does not deliver email to an inbox.

**Explain aloud:** What is the difference between a provider appearing in `providers`, `exports` and a module appearing in `imports`?

## 6. Writing tests

**Purpose:** turn a requirement into repeatable evidence. A useful test describes an observable result or rule, including what must not happen. A test that only checks a function exists, or copies its implementation into the assertion, gives little protection. Testing is a full daily topic even though you also check the other five exercises.

### Arrange, act, assert

- **Arrange:** create the smallest starting state and explicit fake dependencies needed for one behavior.
- **Act:** invoke the operation you are testing, normally once.
- **Assert:** check the result, rejection or state change. Check important forbidden effects too, such as no email after denied access.

Use names such as “rejects a member of another project without calling the handler.” Prefer that to “guard works.” Keep tests independent: fresh fixtures per test, reset spies/fakes, control time, await asynchronous assertions, and close modules/apps/containers. Avoid sleeps, real tokens and assertions tied to private implementation details.

### Exercises — attempt before reading the testing hints

- First level: write a table of accepted/rejected pagination inputs before touching the implementation. Write a focused Vitest test for one boundary, see it fail for the expected reason, implement the behavior in your isolated exercise, then add the remaining cases. Explain why the failure proves something useful.
- Next level: test a practice notification service with an injected fake membership reader and fake email sender. An authorized actor produces one intended message; a denied actor produces none; a failing sender produces the documented failure. Also write guard allow/deny tests for missing actor, missing permission and membership in a different project. Verify the protected handler is not invoked on denial.
- HTTP level: build a tiny fake-only Nest TestingModule and use Supertest against `app.getHttpServer()` after `app.init()`. Exercise route wiring, guard, pipe, controller and response together. Assert status and public response fields, not merely that a mock was called. Check malformed input, authorization rejection and absence of `pkid`/private fields. Do not call the running service on port 7014.
- Database level, when ready: write one separate integration test proving a transaction rolls back when its later write fails. Use the repository's disposable Testcontainers helper, never `.env` or the running development database. Verify the earlier record is absent after the failure; then clean up the disposable resources. Keep real email/S3 replaced with fakes.

**Checks:** make one intentional mistake in the isolated practice implementation and confirm a relevant test fails; restore it and confirm it passes. Ask whether a broken permission check, missing validation or leaked private field would actually be detected. A passing fake-based unit test does not prove real PostgreSQL constraints, HTTP wiring or Resend delivery.

**Explain aloud:** What does each test prove, and what remains outside its scope?

### Actual project examples and commands

- `test/users-dtos.spec.ts`: DTO validation examples.
- `test/serializer-http.spec.ts`: a small fixture controller/module and Supertest response checks without the full application. Read its setup/teardown before copying the pattern.
- `test/foundation.integration.spec.ts`: real PostgreSQL schema and rollback assertions.
- `test/support/isolated-database.ts`: creates a new `postgres:18-alpine` container, builds its DataSource from the container URI, runs migrations there, and exposes `close()` for teardown. The container URI establishes isolation; a database name ending in `_test` alone does not.
- `vitest.integration.config.ts`: selects `test/**/*.integration.spec.ts`, uses test email mode and isolated storage settings, and disables file parallelism. These settings support isolation but do not replace checking each test's dependencies.
- `package.json`: `npm test` excludes `*.integration.spec.ts`; `npm run test:integration` uses the dedicated integration config. `npm run typecheck` checks types, not behavior; `npm run api:check` checks the selected API contract, not successful business workflows.

For a unit test you have created, run only that test first:

```sh
npx --no-install vitest run test/practice/testing/notification-service.spec.ts
```

Later, after inspecting the isolated helper and with Docker available, run your disposable integration test through the existing script:

```sh
npm run test:integration -- test/practice/testing/rollback.integration.spec.ts
```

Those paths are proposed exercises, not files already created. The integration command writes only to its newly created disposable container if you use the helper correctly. Never substitute a development connection string or enable schema synchronization. Do not run the entire integration suite blindly as part of this document exercise. No tests or containers were run to update this guide.

## Hints and small solution shapes — read after attempting

These are starting shapes, not finished production implementations. Keep interfaces in individual files and match the repository's strict types; do not use `any` or suppress diagnostics.

### Decorator hint

```ts
export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ActorContext => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.actor) throw new UnauthorizedException();
    return request.actor;
  },
);
```

Import Nest symbols from `@nestjs/common` and the existing request/actor types from their files. The request type declares an actor, but a runtime check still protects incorrect route wiring. For permissions, use `SetMetadata` with one shared metadata key. In the guard, inject `Reflector` from `@nestjs/core`; read handler/class metadata with an explicit override-or-merge policy.

### Guard hint

Keep the sequence visible: read actor → validate resource identifier as needed → read required permissions → ask the fake membership reader → deny or allow. Use `UnauthorizedException`/`ForbiddenException` in the isolated example. The production app uses `DomainError` and its own filter, so adapting it later requires preserving the established error contract.

### Pipe hint

Start with `PipeTransform<unknown, number>`. Accept `undefined` for the default and a string matching your documented integer format; reject arrays and other shapes. Convert with `Number`, then use `Number.isSafeInteger` and bounds. Throw `BadRequestException` on failure. A whole-query pipe returns a dedicated pagination interface rather than an untyped object.

### Interceptor hint

Use `next.handle().pipe(finalize(() => recorder.record(clock.now() - started)))` for the timing exercise. RxJS `finalize` runs on completion, error and unsubscribe; test success/error deliberately. Use `map` for a public response projection. Keep logging/recording free of credentials, and avoid letting recorder failures replace the original outcome. Test an observable with `lastValueFrom`, `of` and `throwError`.

### Provider hint

```ts
export const PRACTICE_EMAIL_SENDER = Symbol('PRACTICE_EMAIL_SENDER');

// Inside a practice @Module:
providers: [
  PracticeNotificationService,
  { provide: PRACTICE_EMAIL_SENDER, useValue: fakeEmailSender },
],
exports: [PracticeNotificationService],
```

The service constructor uses `@Inject(PRACTICE_EMAIL_SENDER)` and the separately defined interface type. In isolated tests, use `Test.createTestingModule(...)` from `@nestjs/testing`, then `compile()`. Close the testing module afterward. Do not import the real application just to make dependency injection work.

### Writing tests hints

For a pure unit test, import `describe`, `it`, `expect` and `vi` from `vitest`. Use `it.each` for input boundaries. Use `await expect(operation()).rejects...` for asynchronous errors; a missing `await` can leave you with misleading evidence. Test synchronous throws with `expect(() => operation()).toThrow(...)`.

A small solution shape for your **practice** service (the names below are an exercise contract, not existing application APIs):

```ts
it('rejects a nonmember without sending email', async () => {
  // Arrange: both dependencies are local fakes.
  const membership = { isMember: vi.fn().mockResolvedValue(false) };
  const sender = { send: vi.fn().mockResolvedValue(undefined) };
  const service = new PracticeNotificationService(membership, sender);

  // Act and assert: rejection and the forbidden side effect both matter.
  await expect(service.notify('actor-fixture', 'project-fixture'))
    .rejects.toThrow(ForbiddenException);
  expect(sender.send).not.toHaveBeenCalled();
});
```

Implement the practice constructor and interfaces to match the exercise; do not force a production service into this shape just to satisfy the snippet. Import `ForbiddenException` from Nest. Use real public-UUID fixtures when testing UUID validation; the readable placeholder strings above are only for a unit example whose fake does not parse UUIDs.

For dependency-injection tests, use `Test.createTestingModule`, register the service and fake tokens, then retrieve the service with `module.get`. For HTTP tests, call `createNestApplication()` on the compiled testing module, install the validation/guard behavior you intend to test, call `init()`, then use Supertest. Close the app in teardown. A minimal app does not automatically inherit global pipes/interceptors from `src/main.ts`: register them deliberately or state that they are outside this test. Preserve explicit response-policy registration if using the real serializer.

For disposable database tests, pair `beforeAll`/`afterAll` with `isolatedDatabase()`/`close()`, as the existing foundation test does. Never mock away the database constraint whose behavior you are trying to verify. Keep provider failures local and assert rollback of the complete intended operation. Start with one clear rollback example before attempting concurrency tests.

## Small checks you can run yourself

Write tests before assuming these snippets work in your exercise. The repository currently uses Vitest and has `@nestjs/testing`, Supertest and RxJS installed. Pure unit tests and a tiny fake-only TestingModule are enough for this practice; no running server or database is needed.

For an isolated test file you have created:

```sh
nvm use 24.22.0
npx --no-install vitest run test/practice/pipes/pagination.spec.ts
npm run typecheck
```

Replace the example path with your actual practice test. `typecheck` checks the whole checkout, so distinguish your errors from concurrent application changes. Nest decorator metadata behavior in test transforms can differ from the compiled application: use explicit `@Inject(...)` tokens and do not solve a transform failure by weakening types or authentication. A later isolated HTTP test can use a minimal practice module and Supertest without connecting to the production AppModule. This document creates no tests and claims none of these exercises have already passed.

## Daily notebook

Copy this block for each day; retain your previous notes.

- Date / difficulty:
- Decorator: what I built, success/rejection evidence:
- Guard: what I built, cross-project/rejection evidence:
- Pipe: what I built, edge cases checked:
- Interceptor: what I built, success/error/privacy evidence:
- Provider/module: what I built, fake/override/import-export evidence:
- Writing tests: behavior covered, intentional failure detected, isolation and remaining limits:
- One request traced through the five Nest skills, with tests providing the sixth practice topic:
- What I can now write without help:
- One question to investigate tomorrow:
