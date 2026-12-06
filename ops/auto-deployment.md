# Deployment after merging to main

The user authorized automatic backend deployment on 6 December 2026. Every push
to `main`, including a PR merge, starts verification immediately. Production waits
for dependency audits, static/contract/privacy tests, disposable PostgreSQL tests,
image startup and Compose checks. PRs and manual verification runs do not deploy.
An older queued commit is skipped when it is no longer the current main head.

The deploy job downloads the exact image artifact built and tested in that run,
checks its SHA-256 and streams it over strict host-key-verified SSH. A dedicated
repository secret `ARCHKALINGA_RELEASE_KEY` is restricted by the server's
`authorized_keys` forced command to `ops/receive_release.py`. It cannot open an
interactive shell, forward ports, copy arbitrary files or run other SSH commands.
`ARCHKALINGA_KNOWN_HOSTS` contains the previously verified host public key. Neither
secret nor the existing provider environment is in Git or image artifacts.

The installed receiver operates only `/opt/archkalinga-v14`, serializes releases
and accepts exactly one checksummed image tag. It requires 3 GiB disk headroom,
compares the current and incoming migration assets, and refuses changed migration
files. It never runs migrations, replaces volumes or recreates database/Redis
containers. A schema-changing merge therefore needs a separately reviewed manual
maintenance plan and will fail deployment while the existing service remains up.

For a compatible release, only API and worker writers stop. The receiver hashes
all 41 application tables in a read-only transaction, creates a private custom
PostgreSQL dump, checks that its archive directory is readable, and retains the
previous mode-0600 environment for rollback. It changes only `APP_IMAGE` and
`EMAIL_FROM=notifications@archkalinga.com`; the existing Resend key and every other
environment setting are preserved. A second fingerprint must match before writers
restart. API readiness, worker health, persistent service container IDs and todo
lab container/image/start metadata are checked. No email or S3 test is sent.

If application startup or checks fail, the previous environment and application
image are restarted. No database restore/down migration runs automatically, and
normal writes made after successful startup are never overwritten. The release
receipt and previous environment remain private under `.releases/`; database dumps
remain under `.backups/`. The receiver leaves older images available for rollback
and refuses low-disk releases instead of pruning unrelated Docker resources.

This single-instance MVP release has a brief API/worker interruption. Current
production data and the todo lab are retained. Host Nginx, TLS, firewall, the
frontend and other stacks are outside the receiver's update scope. Infrastructure
changes to Compose, proxy, backup or receiver scripts require a separate reviewed
installation; ordinary backend merges deploy through the installed receiver.

Verification includes restricted command/archive validation, exact preservation
of environment settings, failed-health rollback, schema-change refusal, private
rollback files and successful data/lab checks. The fingerprint SQL is exercised
against a fresh Testcontainers PostgreSQL database and detects changes without
writing application tables. A readable backup directory is not a full restore
drill; retain the separately verified restore procedure and off-server backup work.
