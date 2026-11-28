# Docker Compose deployment

The default Compose stack runs PostgreSQL, a one-shot Prisma migration service, a non-root NestJS API, and an unprivileged NGINX server for the Vue build. NGINX serves the frontend and proxies `/graphql` and `/healthz` on the same origin. GraphQL queries and mutations use HTTP. Subscriptions use WebSocket upgrades on `/graphql`. Only the web port is published to the host, on loopback.

## Hosted demo

The [public demo](https://pro.russmarket.moonlightentry.space/) uses a synthetic roster. Visitors can save and publish the shared schedule.

Rig12 builds reviewed revisions under `/opt/russmarket-pro/releases/<commit>`. The `current` symlink identifies the active release. The host-only `compose.nebula.yaml` keeps the loopback binding and adds the Rig12 Nebula address on port `18120`. Planet1 Caddy terminates public HTTPS and reaches the web container through Nebula. Timeweb serves the public A record.

On Rig12, `russmarket-pro.service` starts the Compose stack after Docker and the Nebula address are ready. The deployment uses the stable `russmarket-pro` Compose project and persists schedules in its PostgreSQL volume. Keep the host-only `deploy.env` outside the release tree.

To inspect the running release on Rig12, run the following commands.

```sh
base=/opt/russmarket-pro
release=$(readlink -f "$base/current")
docker compose --project-directory "$release" --env-file "$base/deploy.env" \
  -f "$release/compose.yaml" -f "$base/compose.nebula.yaml" ps --all
systemctl is-enabled russmarket-pro.service
curl --fail --show-error http://127.0.0.1:18120/healthz
```

From an external client, verify the [public HTTPS health endpoint](https://pro.russmarket.moonlightentry.space/healthz) and open the scheduler.

For releases that affect subscriptions, verify that `wss://pro.russmarket.moonlightentry.space/graphql` accepts `graphql-transport-ws` and that `subscription { scheduleChanges { revision } }` returns the saved revision. The backend shares one PostgreSQL listener session per process with active subscriptions. Give that listener a direct or session-pooled PostgreSQL connection so it can retain its `LISTEN` registration.

For an update, back up PostgreSQL before schema changes. Stage the reviewed source under a new release directory and use that directory in the Compose command with `up -d --build --wait`. For a frontend-only update, use `up -d --no-deps --build --wait web`. Keep the Compose project name, PostgreSQL volume, and deployment environment stable.

Compose updates the live services immediately. Verify the migration, public health endpoint, and schedule query before pointing `current` at the new release. If a check fails and the migrated schema supports the previous release, rerun Compose from the release still referenced by `current` to restore its services.

If the previous release cannot use the migrated schema, deploy a fix with the current schema or restore a compatible PostgreSQL backup before redeploying the previous release. Account for schedule writes made after the backup before restoring.

## Local deployment

```sh
pnpm env:setup
docker compose config --quiet
docker compose up -d --build --wait
pnpm smoke
docker compose ps --all
```

The migration service waits for PostgreSQL and must exit successfully before the API starts. API readiness checks the migrated default schedule and reads the roster, template, and shift tables through Prisma. NGINX passes its own health check once that check succeeds. Use `docker compose down` to stop the stack and retain the database volume.

## Deploy on a Docker host

1. Check out the reviewed revision. Provision a server-only environment file or inject the values via the host secret manager. Set a stable `COMPOSE_PROJECT_NAME`, a free loopback `WEB_PORT`, and a randomly generated hexadecimal `POSTGRES_PASSWORD`. Compose interpolates this password into PostgreSQL's connection URL. Keep the file out of Git and the build context.
2. Build and start the stack with `docker compose --env-file /path/to/deploy.env up -d --build --wait`. The backend uses `db` on the Compose network. `DATABASE_URL` in a worktree's local file is for host development.
3. Route HTTPS from the host reverse proxy to the published loopback port. Choose access controls before connecting the application to real data. The assignment demo uses synthetic employees.
4. Check the migration exit code and service health with `docker compose --env-file /path/to/deploy.env ps --all`. From the same host, run `pnpm smoke <web-port>` or verify HTTP and GraphQL from the proxy.

For updates, keep the Compose project name stable, back up PostgreSQL before schema changes, fetch the reviewed revision, and repeat the deploy and smoke check. Give the only full copy of persistent data a backup before removing any volume. A previous image can be redeployed if the applied schema remains compatible.
