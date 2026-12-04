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

## Task submission limits and upload recovery

The complete task creation request uses `POST /projects/:projectId/task-submissions`. Configure `TASK_SUBMISSION_MAX_CHECKLISTS`, `TASK_SUBMISSION_MAX_FILES`, `TASK_SUBMISSION_MAX_FILE_BYTES` and `TASK_SUBMISSION_MAX_JSON_BYTES` within the ceilings in `.env.example`. Upload cleanup recovery records use `STORAGE_CLEANUP_DIRECTORY` (default `.data/storage-cleanup`).

The task terminology update changes the HTTP path and operation identifier (`TaskCreationController_createTask`), request schema (`TaskSubmissionInput`), task-specific error codes, retry operation (`CREATE_TASK_SUBMISSION`), internal retry-key prefix (`task-submission:`), schedule reason/activity event (`TASK_SUBMISSION_CREATED`) and new object-key prefix (`task-submissions/`). Consumers must adopt these names together. Existing object references and historical snapshots are not rewritten. Previously persisted retry records require a reviewed compatibility plan before adopting this version against populated application data; no existing-data migration is included or applied.

Task creation accepts only the complete wizard request at `POST /projects/:projectId/task-submissions`. The former simple `POST /projects/:projectId/tasks` route has been removed and returns 404. Callers must send `TaskSubmissionDto` with nested `task` details and checklist/document/dependency inputs; there is no simple-input adapter or override.

### Change request delivery

Change request creation and lifecycle updates use the shared durable background job queue. Run the API and `npm run start:worker` with the same database and Redis configuration; the API process alone does not process inbox or email deliveries. Current lifecycle events queue workflow emails through the existing email adapter. New thread messages are inbox-only. The sender never receives their own notification, and current request authorization is checked before inbox insertion and again before email delivery. Emails link to `/inbox` under the configured web origin without embedding private request details. Provider configuration and real email tests remain subject to the secure approval flow. This change does not replay previously delivered events or backfill old email jobs.
