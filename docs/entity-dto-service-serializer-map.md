# Entity, DTO, service, relation and serializer map

The inspected REIMS pattern separates generated numeric `pkid` from public UUID `id`, resolves request UUIDs in services and uses feature serializers. Its inverse-side relation callbacks do not declare referenced columns. This implementation joins ordinary relations to target primary `pkid`, keeps SQL tenant/composite constraints independently authoritative, and retains transaction-scoped EntityManager writes. It does not copy Active Record persistence, automatic version changes or a blacklist of known secrets.

## Identity and relation ownership

`src/common/entities/base.entity.ts` defines only generated internal integer `pkid` and the original unique generated UUID `id`. Existing rows keep their UUIDs. Existing revision counters and timestamps remain in their feature definitions.

For `UserSession`, the database still stores `user_sessions.user_pkid`; the entity declares only the `user` relation. The former `userPkid` and VirtualColumn `userId` properties are removed. Load the required `user.id`/`user.pkid` explicitly; assign an authorized resolved user in the same transaction. Public JWT `sub`/`sid` remain account/session UUIDs. Explicit read-only `*_uuid_rows` views derive public UUID fields for focused raw SQL; they are not tables or write adapters.

Use `{ id: publicUuid }` for updates/deletes by public identity. TypeORM's primitive identifier shorthand means numeric primary key. Find relational rows with nested criteria such as `{ user: { id: publicUserId } }`; select only necessary relation fields and map the UUID fields into the established response DTO. Do not add scalar aliases/getters or `@RelationId`. Preserve ordering and base-table locks when joining nullable relations.

## Navigation by feature

| Business action                                      | DTO → controller → transaction/service                                                          | Entity and relation persistence                                                                                                                            | Public output                                                                                                                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account/session/recovery                             | users/dtos → users/controllers → account.service, session.service, otp.service                  | users/entities User/UserSession; scoped account resolution and session.user assignment                                                                     | users/serializers; SessionTokensSerializer/SessionOtpChallengeSerializer preserve intentional tokens, profile queries retain existing safe selection |
| Workspace/project roles, invitations and memberships | workspaces/projects DTOs/controllers → named membership/role/invitation/ownership services      | Explicit workspace/project/user/role relations; composite same-tenant constraints remain in SQL                                                            | Feature serializers and existing envelopes; no internal identity or private user object expansion                                                    |
| Create/assign/change reportee                        | tasks/dtos → TasksController → TasksService named methods → create-task/task-updates            | create-task-record resolves scoped Project/User/Task/classification entities and assigns named Task relations; task-assignee rows resolve existing targets | TaskResponseSerializer and explicit list/update serializers; current task query returns UUID projections                                             |
| Submit/review/reopen checklist                       | checklists/dtos/controllers → ChecklistsService → apply-checklist-action + shared XState policy | Numeric entry/status/submission/evidence references; exact public document/submission UUID identity in saved outcomes and immutable snapshots              | ChecklistActionResult/Replay serializers; history note/evidence fields explicitly mapped                                                             |
| Task branch/packages/comments/views                  | TaskStructureController, package and collaboration controllers → named services                 | Existing transaction/lock order, branch/progress rules, local dependencies, compensated storage, comment relation resolution retained                      | Task/collaboration serializers; TreeViewResponse/BoardViewResponse and PublicTaskUser expose only allowed nested fields                              |
| Documents and change requests                        | Feature DTOs/controllers → definition/file/request/review/conversation services                 | Scoped entity resolution; original version/evidence/review-round lifecycles and current authority preserved                                                | documents/change-requests serializers plus existing explicit public response functions; binary content remains guarded                               |
| Scheduling                                           | DTOs/controllers → planning/input/calculation/query functions                                   | Numeric dependencies/calendars/run/result references; pure calculations still use public UUID graph identity and immutable input snapshots                 | scheduling serializers; complete operational graph bounds and advisory semantics retained                                                            |
| Audit, retry, notifications and errors               | Explicit activity/retry/delivery helpers + inbox/SSE/ErrorFilter                                | Same transaction manager for domain/history/results/delivery; JSON identifiers remain UUIDs                                                                | Public audit field vocabulary, typed endpoint allowlists, narrow audit actor, safe errors and explicit SSE serializer                                |

Paths in the table are relative to `src/`. See `identity-relations-and-public-responses.md` and `serialization-navigation.md` for exact files and allowlist details. Every response class has its own feature-local file and intentional exports; the shared public base contains only UUID identity when genuinely shared. New private fields remain excluded by default.

## Adding an API manually

Follow `docs/add-an-api.md`, then make the identity/response boundaries explicit:

1. Accept UUIDs in a validated DTO and authorize the current actor/scope in the transaction.
2. Resolve the referenced entity with the same EntityManager. Assign the relation, or a `{ pkid: resolved.pkid }` reference to that already resolved row. Never accept a client pkid or assign a UUID projection as a writable foreign key.
3. Retain expected revision, current authorization on replay, lock order, audit, saved result and event intent. Keep pure workflow policy separate from storage.
4. Return a deliberate UUID projection and its endpoint-specific serializer. For a new/approved response shape, update the selected contract and regenerate/review the allowlist; do not dump an entity or rely on a newly added field being safe.
5. Test UUID input → persisted numeric key → unchanged UUID output, invalid/foreign UUIDs, rollback, retries and private fields in arrays/nested users through actual HTTP. Run serializer/API drift checks as well as behavioral checks.

The only contract-artifact cleanup removed an already unsupported dashboard response variant; actual tree/board shapes and all 121 retained routes remain. No imports/reporting functionality was introduced.

## Migration and verification boundary

`docs/key-conversion-inventory.json` inventories all 41 tables and 117 converted relationship columns, exact relation owners, targets and nullability. `numeric-identity-migration.md` explains ordered backfill, PK/FK/index/check/sequence/trigger conversion, compatibility and recovery limits. Its populated fixture represents rows in all 41 tables, including cycles and immutable history.

No migration was applied to existing application data. Synchronization/startup migration remain disabled. Full checks and limitations are recorded in progress.md; provider/deployment readiness is separate.
