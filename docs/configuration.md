# Local database and JWT configuration

The current local configuration follows backend 1.2, rather than backend 1.3:

- `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD` retain the existing 1.2 local settings. The port is 5432. Pool size defaults to 20; local field-based SSL is disabled, matching the 1.2 local configuration.
- `POSTGRES_DB=archkalinga_v14` gives 1.4 its own database. The name guard still refuses 1.2/1.3 application databases. `synchronize` and startup migrations remain disabled.
- `SECRET_KEY` is the configured signing key, copied from 1.2. `JWT_SECRET` is not used. Access tokens remain HS256 with a 15-minute lifetime. Required 1.4 session/type/generation checks, issuer/audience scoping, rotation and revocation remain intact; this is configuration reuse, not cross-version token/session compatibility.
- Development accepts the existing non-empty 1.2 key. Production requires at least 32 characters. No key was generated or regenerated.
- Previously authorized S3/email settings copied from 1.3 remain unchanged. No provider email or storage operation was performed.

The real `.env` is ignored by Git and has owner-only mode 0600. `.env.example` contains placeholders only. Never print or commit real values.

Verified configuration values privately against the source, then verified a sign/verify round trip using the compiled code without printing the token. A read-only connection attempt to `archkalinga_v14` returned PostgreSQL 3D000: the database does not exist. Database creation/schema initialization remains pending. No existing application database was migrated or modified.

After the separate database is explicitly provisioned, use the documented explicit migration procedure for its fresh schema. Integration tests continue to use disposable testcontainers and test-only email/storage settings, independent of the real local configuration.
