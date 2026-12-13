# MVP deployment

Initially deployed on 5 December 2026 at `https://api.archkalinga.com`; readiness is
`/health/ready` and Swagger is `/api/docs/`. `mvp-deployment` was pushed and merged
through PR #12, with the exact passing CI image deployed to a fresh database.
Both root/www frontend origins are allowed; `https://www.archkalinga.com` remains
the canonical email-link origin. All 14 migrations ran, and all 41 application
tables were verified empty before startup. Subsequent live records are preserved.
Complete production environments are installed with mode 0600 and excluded from
Git; existing provider credentials were reused without being exposed.

API/worker/database/Redis health, public HTTPS/CORS/CSRF, protected internal ports,
initial backup restoration and unchanged todo configuration/containers/private
access were verified. Daily on-server backups are enabled; automated encrypted
off-server transport/retention still needs an approved destination. No provider
test email or storage mutation was performed. Detailed evidence and the deployed
image/source identifiers are in `docs/progress.md`. Earlier preparation snapshots
below are historical and do not authorize reinitializing the now-populated service.

The authorized 6 December update runs commit `b0339398619b03202cc76858fad4a553d60e9c71`
with sender `notifications@archkalinga.com`, preserving all data and existing provider
keys. Main merges now automatically verify and deploy through the restricted
[release pipeline](auto-deployment.md); PR #14 and run 47664953487 verified the first
automatic release. A fresh disposable restore matched all 41 application tables.

## Empty first-run data and required definitions

All 14 packaged migrations run once against the freshly provisioned v1.4 database
before API/worker startup. The image build itself never runs database migrations.
No sample accounts, workspaces, projects, tasks, documents or delivery rows are
seeded. This model has no global permission catalog table: required Owner/Member
permission sets and project canonical statuses/calendar are created in the same
transaction as their owning real workspace/project. Do not create dummy tenants
to initialize them. `ops/verify-empty-database.sql` asserts that all 41 application
tables are empty and the separate migration metadata has all 14 entries.

`ops/install-deployment-environment.mjs` is an explicit first-rollout command: it
reuses only approved provider settings from ignored `.env`, generates dedicated
database/signing secrets, validates configuration, creates mode-0600 ignored
`.env.deploy` and transfers it over strict verified SSH without logging values.
It refuses to overwrite existing environment files. Neither real file is committed.

The following preparation snapshot was recorded before the authorized deployment
for fewer than 10 initial users. Keep the existing todo lab intact. Fresh-database
commands below are rebuild documentation, not commands to rerun on current data.

## Read-only VPS inspection

SSH used the existing dedicated key with batch mode, strict host-key checking
and no host-key changes. No credentials or application records were read.

| Observation       | Result                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Server            | todo-lab-01, x86_64, Ubuntu 24.04.4 LTS, 1 vCPU / 2 GB                                      |
| Memory snapshot   | 1,914 MiB total, 575 MiB used, 1,339 MiB available                                          |
| Swap              | 1,023 MiB total, 27 MiB used                                                                |
| Root filesystem   | 38 GB total, 5.5 GB used, 31 GB available                                                   |
| Load average      | 0.00 / 0.03 / 0.04                                                                          |
| Docker / Compose  | 29.1.3 / 2.40.3                                                                             |
| Existing lab      | API and PostgreSQL healthy; Nginx running; migration job exited 0                           |
| Existing exposure | SSH on IPv4/IPv6; lab HTTP on 127.0.0.1:8080; tailnet HTTP on port 80                       |
| Tailscale Serve   | Existing lab hostname routes to 127.0.0.1:8080, tailnet only                                |
| Host services     | Docker and tailscaled active; host Nginx inactive                                           |
| Existing backups  | Daily timer present; latest service result success / exit 0; dump metadata dated 5 December |
| New directory     | /opt/archkalinga-v14 absent                                                                 |

The Hetzner console separately showed no attached Cloud Firewall and disabled
Hetzner disk backups. `sudo -n ufw status verbose` required a password, so host
firewall policy remains unverified. Tailscale status was subsequently readable
without sudo. Backup contents, restore integrity, kernel firewall rules and
security patch posture were not inspected. Available RAM is a point-in-time
measurement, not a capacity guarantee.

## Proposed MVP layout

One Compose project, `archkalinga-v14`, under `/opt/archkalinga-v14`, with one API,
one worker, PostgreSQL 18, Redis 8 and Nginx. This matches the PostgreSQL/Redis
major versions used by disposable verification. No Kubernetes, replicas or load
balancer are needed for this starting scope. Existing lab resources remain in
their own project. Nothing shares its database, queues or volumes.

Only Nginx publishes a port: **127.0.0.1:18014**. PostgreSQL and Redis use an
internal Docker network; API and worker also have outbound networking for
approved providers. Separate named volumes preserve PostgreSQL, Redis AOF and
storage-cleanup records. PostgreSQL 18's volume mounts at `/var/lib/postgresql`
(not the PostgreSQL 17 lab's data path).

The dedicated proxy network is `172.30.14.0/28`, with gateway `172.30.14.1`
and Nginx at `172.30.14.2`. The API is pinned at `172.30.14.3` so dynamic
allocation cannot take the proxy's address. API trust is fixed to the proxy alone.
Check host routes and existing Docker networks for overlap before provisioning;
if the range changes, update Compose and Nginx together and rerun verification.
The proxy and API share this network; the worker has no attachment to it.

## Proxy trust and throttling

`TRUSTED_PROXY_ADDRESSES` defaults to empty. Only comma-separated literal IPv4 or
IPv6 addresses are accepted; booleans, hop counts, hostnames, named ranges and
CIDRs are rejected. Express uses the real socket peer unless it matches that
explicit list. The deployment sets only `172.30.14.2`, not the whole Docker subnet.
The host TLS edge overwrites forwarded headers with its actual client address;
container Nginx accepts that address only from the dedicated host gateway,
then replaces the forwarded headers again before passing to the API. Direct
container clients cannot supply their own effective IP. The loopback listener
is an administrative trust boundary: do not expose it or grant untrusted users
access to the host/Docker daemon. Additional upstream proxies/CDNs require a
reviewed trust configuration; do not append their supplied headers blindly.

This follows the [Express proxy trust model](https://expressjs.com/en/guide/behind-proxies/)
and [Nginx real-IP directives](https://nginx.org/en/docs/http/ngx_http_realip_module.html).
Existing per-instance shared and route-specific budgets are unchanged. Separate
users on the same public/NAT IP still share a budget by design.

API and worker use the same non-root Node 24.22.0 image, read-only root filesystems,
bounded temporary directories, dropped capabilities and graceful shutdown.
Each has a five-connection database pool. Steady service memory limits total
1,216 MiB: API 512, worker 256, PostgreSQL 256, Redis 128, proxy 64. These are
ceilings, not reservations. Redis uses 64 MiB maxmemory and `noeviction`; alert on
queue growth rather than evicting BullMQ keys. A migration job has its own 384 MiB
limit and runs with application writers stopped. Avoid builds on the small VPS;
build and test images in CI or on this computer for **linux/amd64**.

Fewer than 10 users is a reasonable starting target for this host, subject to
real upload/scheduling usage. The example intentionally limits task submissions
to five files of 5 MiB and Nginx limits whole requests to 32 MiB. This also limits
other upload routes; do not promise the full application upload ceilings.
Multer buffers multipart files before domain limit checks, so concurrent uploads
still need measurement. Increase capacity if memory pressure, OOM restarts,
latency or sustained swap usage appears. Health status alone does not restart
an unhealthy container; the restart policy acts when its process exits.

## Files and local verification

- `Dockerfile` builds the API contract and copies runtime contracts/SQL assets.
  `.dockerignore` excludes real environments, local state, backups and credentials.
- `compose.yaml` has no automatic build or startup migration. The maintenance
  profile contains the explicit migration command.
- `.env.deploy.example` contains inert provider placeholders. Real deployment
  secrets belong only in ignored `.env.deploy`, mode 0600. Use random hex or
  base64url secrets without dollar signs, quotes or spaces to avoid differences
  between Compose interpolation and raw container env-file parsing. Do not reuse
  development signing keys or copy the existing `.env`.
- `ops/compose.sh` fixes the project/file selection. Do not print resolved
  `docker compose config`, `docker inspect` environments or provider credentials.
- `ops/check-worker.mjs` checks the Redis worker heartbeat. `/health/ready` checks
  PostgreSQL only. Neither proves actual S3/email delivery.
- `ops/backup.sh` creates a custom-format PostgreSQL dump with restrictive file
  permissions. The systemd unit/timer are prepared, not installed; 03:00 UTC is
  05:00 Kigali, with up to five minutes of jitter. Retention/off-server transfer
  are deliberately not enabled or destructive by default.
- `.github/workflows/verify.yml` verifies PRs/manual runs; main pushes additionally
  deploy their verified artifact through a dedicated restricted SSH release key.

Placeholder-only checks (do not start the Compose application):

```sh
APP_ENV_FILE=.env.deploy.example docker compose --env-file .env.deploy.example --profile maintenance config --quiet
bash -n ops/compose.sh ops/backup.sh
```

Build and exercise the packaged image locally with Node 24 and Docker:

```sh
docker build --platform linux/amd64 -t archkalinga-v14:deployment-review .
DEPLOYMENT_TEST_IMAGE=archkalinga-v14:deployment-review node ops/verify-deployment.mjs
DEPLOYMENT_TEST_IMAGE=archkalinga-v14:deployment-review node ops/verify-compose.mjs
```

The image verifier creates its own network and fresh Testcontainers PostgreSQL,
Redis, API, worker and proxy containers. It never reads `.env`/`.env.deploy` and
uses test email plus an unreachable storage endpoint. It verifies all migrations,
41 application tables, non-root writable cleanup storage, proxied health/docs,
unauthenticated SSE rejection, live/stale worker heartbeat and Redis/database
outage behavior. The two-proxy fixture verifies that forged forwarded addresses
cannot escape a client's budget and that a second client has its own budget.
The Compose verifier starts a randomized Testcontainers project using the actual
file, fake secrets/providers and a random loopback port; it verifies explicit fresh
migration, fixed addresses, read-only/non-root runtime and writable named cleanup
storage, then removes only that disposable project's volumes. The fixed test
subnet must be free on the test host. Neither verifier tests live providers,
authenticated SSE, HTTPS, named-volume recovery or production load.

## Fresh-host rebuild procedure — never rerun on existing data

1. Choose the real frontend/API domains and private staging versus public access.
   Keep frontend and API on the same HTTPS site because refresh cookies are
   `Secure` and `SameSite=Strict`. Set the exact `WEB_ORIGIN` including scheme and
   port. The current Tailscale HTTP lab route cannot exercise production cookies;
   leave that route unchanged. Use a separately approved HTTPS hostname/route.
2. Review the host firewall and Cloud Firewall policy for both IPv4 and IPv6.
   Public access needs a TLS edge and deliberate 80/443 access; never publish DB,
   Redis or the API directly. `ops/nginx/https-site.conf.example` is an uninstalled
   host-site example requiring domain replacement and real certificates. No
   provisioning script is provided that could overwrite the lab's setup.
3. Review dependency audit findings and proxy throttling before public launch.
   The exact-address trust and forwarded-header spoofing fixes are prepared and
   tested locally. Verify the actual host bridge gateway and proxy address before
   exposing HTTPS, and ensure `172.30.14.0/28` does not overlap existing networks.
   Full and production audits currently report zero vulnerabilities; recheck the
   lockfile before the release rather than assuming this result never changes.
4. Complete the secure approval flow for S3 and Resend settings. Verify private
   bucket policy, sender domain, encryption, retention and object recovery. The
   example uses test email and unreachable storage; it cannot serve real signup
   verification/recovery or document uploads. No real provider tests have run.
5. Build a commit-tagged linux/amd64 image on a trusted machine/CI, run the checks,
   record the resulting image ID/digest and transfer only the image plus reviewed
   Compose/ops files. Keep credentials separate, entered through secure setup.
   Create the separate app directory and mode-0600 `.env.deploy` only after rollout
   authorization. Confirm the database/volume is newly provisioned and empty;
   its name alone is not evidence of isolation.
6. For that **fresh deployment only**, the future sequence from its directory is:

   ```sh
   bash ops/compose.sh up -d --wait db redis
   bash ops/compose.sh --profile maintenance run --rm --no-deps migrate
   bash ops/compose.sh up -d --wait api worker proxy
   curl --fail http://127.0.0.1:18014/health/ready
   bash ops/compose.sh exec -T worker node ops/check-worker.mjs
   ```

   Do not execute this against any existing application database. Current code
   requires migrations through 0014, including prepared numeric identity 0010;
   synchronization and startup migrations stay disabled. Existing-data adoption
   requires the separately reviewed migration plan. Never run `down -v` on retained
   data. Migration failure is a stop condition, not permission to delete volumes.

7. Enable the approved TLS edge, then verify real browser login/refresh, exact
   CORS/CSRF behavior, permissions, uploads/downloads, authenticated SSE and delivery
   with separate approved test accounts/provider actions. Verify the existing lab
   still works. Local HTTP readiness is not evidence of browser readiness.
8. Before MVP users store real work, install/verify the backup timer and configure
   encrypted off-server copies with retention. Schedule daily database dumps and
   a restore drill into a fresh Testcontainers database. Preserve the cleanup
   volume and signing key securely, and separately protect immutable S3 objects;
   a PostgreSQL dump is not a backup of the entire service. The application has
   no automatic scanner for fallback cleanup JSON files, so retained files need
   manual reconciliation through reviewed storage cleanup procedures.

## Releases, rollback and monitoring

The authorized [main-merge deployment pipeline](auto-deployment.md) verifies each
main commit, then releases its exact tested image through a restricted SSH command.
Compatible releases take a backup and preserve existing data, environment keys and
the todo lab. Changed migration assets stop automatic deployment and require a
separate reviewed maintenance plan; no existing-data migration runs automatically.
Keep the previous image available. An image rollback is safe only when the schema
is compatible; never blindly roll back code after 0010/0014 or automatically run
down migrations. Recovery can require a verified restore and an explicit decision
about writes made since the backup.

Monitor host available memory/swap/disk, container restarts/OOM state, API errors
and latency, DB pool/locks, Redis memory, heartbeat age, pending/failed/parked
delivery rows, backup age/size and disk growth. Keep at least two reviewed images;
do not run global Docker pruning on this shared host. Review log retention without
recording credentials, request bodies or private route identities. For the first
MVP, manual release plus a daily operational check is sufficient; notifications
and off-server backup transport still require concrete configuration.

## Dependency audit observed during preparation

The initial audit reported vulnerable cross-spawn/glob/minimatch dependency
chains. The user's authorized follow-up pins cross-spawn 7.1.1, glob 14.0.6 and
affected minimatch ranges to 11.0.10 through npm overrides. TypeORM stays at
0.3.31 and all direct dependency versions remain unchanged. Glob 14.0.6 is the
[upstream patch for its ignore-pattern advisory](https://github.com/isaacs/node-glob/security/advisories/GHSA-c6wh-w8c3-cv3g).
Full and production-only npm audits now report zero vulnerabilities. The lockfile
is checked by clean Docker `npm ci`, including the production prune. Compatibility
tests exercise TypeORM class discovery, Nest asset matching and archiver selection;
the complete disposable suite and image verifier exercise their actual consumers.
Do not remove the overrides until upstream ranges resolve to patched versions,
and do not run `npm audit fix --force` to replace TypeORM with a different major.

## Information needed for the MVP rollout

- The API hostname, actual frontend HTTPS URL, and access to their DNS settings.
  Confirm whether the MVP will be public or restricted to a private tailnet.
- Through the secure configuration flow: the approved private S3 bucket/region/
  endpoint and scoped credentials, plus the Resend verified sender and key. Never
  paste secrets into chat. Separately authorize the exact provider verification
  actions before an email send or object upload/download/delete test.
- An encrypted off-server backup destination and retention period. An existing
  destination can be used; approve any new paid service/budget separately.
- Confirm a fresh v1.4 database with no old application data copied, and identify
  the initial administrator account if platform administration is needed.
- Explicit approval of the concrete rollout (files/image, new volumes/database,
  TLS/firewall changes, backup schedule and approved provider tests) after those
  choices are filled in. Preserve the existing lab and its Tailscale route.
