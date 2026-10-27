# Relation-centered entities and UUID responses

This refactor applies only to backend 1.4. All 117 relationships now have a single TypeScript property: the named TypeORM relation. The 234 previous readonly numeric FK / public UUID VirtualColumn declarations are removed. All 41 entities retain their own internal generated `pkid` and unique public UUID `id`. The database still has the same numeric foreign-key columns, indexes, uniqueness, nullability, tenant/composite constraints and deletion behavior.

See [the complete inventory](relation-centered-entity-inventory.md) and [entity → DTO → service → serializer navigation](entity-dto-service-serializer-map.md). `key-conversion-inventory.json` preserves old names as migration provenance; its relation/physical-column/target/nullability entries describe the surviving mappings.

## One complete before/after example

Before, UserSession declared three properties for one relationship:

```ts
@Column({ name: "user_pkid", type: "integer" })
readonly userPkid!: number;
@VirtualColumn({
  type: "uuid",
  query: (alias) =>
    `SELECT reference.id FROM users reference WHERE reference.pkid = ${alias}.user_pkid`,
})
readonly userId!: string;
@ManyToOne("User", { nullable: false, onDelete: "RESTRICT" })
@JoinColumn({ name: "user_pkid" })
user?: Relation<User>;
```

After, the entity declares only the relation (own `pkid` and UUID `id` remain inherited):

```ts
@ManyToOne("User", {
  nullable: false, onDelete: "RESTRICT", eager: false, cascade: false,
})
@JoinColumn({ name: "user_pkid" })
user?: Relation<User>;
```

Public UUID input still arrives in a validated DTO/route or authenticated context. Resolve it with the current transaction manager and the operation's authorization policy, then assign the actual relation. A focused persistence example, after the account's existence/current authority has been established, is:

```ts
const user = await manager.findOneOrFail(User, {
  where: { id: publicUserId },
  select: { id: true, pkid: true },
});
const session = new UserSession();
Object.assign(session, { user, refreshTokenHash, expiresAt });
await manager.save(session);
```

The current refresh operation loads the existing session with an explicit `user` join; `lockActor` resolves and locks the account and checks the session's user relation with that account's numeric identity. It validates current generation/disabled state and updates the session through the same transaction. It uses the resolved `user.id` for JWT `sub` and `session.id` for `sid`. It does not put a numeric key into either identifier.

The response remains the existing session token contract, mapped by `SessionTokensSerializer` through `PublicResponseInterceptor` and the operation-ID registry:

```json
{
  "accessToken": "intended-access-token",
  "expiresIn": 900,
  "csrfToken": "intended-csrf-token"
}
```

Related user entities, refresh hashes, credential fields and numeric keys are not response fields. Where an existing endpoint intentionally returns `userId`, its feature mapper extracts the selected `user.id` into that response DTO; it does not add `userId` back to the entity. Tree/board nested users retain only the approved UUID/display-name fields.

## Read/write and serialization boundaries

Feature queries select the identity/fields needed from each relation. User joins do not load password/recovery/session fields by default. Joins are explicit, never global eager loading; collection reads retain their pagination and ordering. Nullable joins use base-table lock targets where required, preserving transaction and concurrency behavior. Raw UUID SQL projections remain explicit read-only database views rather than duplicate entity mappings. Pure scheduling rules and immutable historical JSON still use their deliberate UUID graph/snapshot values.

Every selected JSON operation still uses the reviewed response schema and feature-local default-excluded class. Plain results, nested relations, arrays and envelopes pass the same mapper. Unknown fields are not traversed, so private circular relation graphs are excluded; authored open JSON rejects cycles and arbitrary entity instances. Optional fields/null values retain the established schema semantics. Intentional auth tokens remain allowlisted. Binary and SSE handlers retain their explicit guarded writers. No public response expansion is implied by relation-centered persistence.

Intentional scalar UUID exceptions are `Notification.sourceEventId` (delivery correlation without a foreign key), `ChecklistReviewNote.noteId` (logical immutable revision-series identity), and `AuditEvent.resourceId` (polymorphic historical resource). Stored snapshot/payload UUIDs and public route/DTO/response identifiers are likewise not duplicate entity FK properties.

## Database and verification boundary

This change needs no new migration: TypeORM constructs the same physical join columns from the existing `@JoinColumn` definitions. Synchronization and automatic startup migrations remain disabled. Prepared numeric-identity migration 0010 from the earlier task remains unchanged and unapplied to existing application data. All PostgreSQL tests use fresh testcontainers; no application database, provider or frontend is used for verification.

Exact test outcomes are recorded in [progress.md](progress.md). Real dataset load/query benchmarking and deployment/recovery rehearsal remain outside this verification.
