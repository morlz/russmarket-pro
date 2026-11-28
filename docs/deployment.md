# Docker Compose deployment

The default Compose stack runs PostgreSQL, a one-shot Prisma migration service, a non-root NestJS API, and an unprivileged NGINX server for the Vue build. NGINX serves the frontend and proxies `/graphql` and `/healthz` on the same origin. Only the web port is published to the host, on loopback.

## Local deployment

```sh
pnpm env:setup
docker compose config --quiet
docker compose up -d --build --wait
pnpm smoke
docker compose ps --all
```

The migration service waits for PostgreSQL and must exit successfully before the API starts. API readiness runs a Prisma query against PostgreSQL. NGINX passes its own health check once that API is reachable. Use `docker compose down` to stop the stack and retain the database volume.

## Deploy on a Docker host

1. Check out the reviewed revision. Provision a server-only environment file or inject the values via the host secret manager. Set a stable `COMPOSE_PROJECT_NAME`, a free loopback `WEB_PORT`, and a randomly generated hexadecimal `POSTGRES_PASSWORD`. Compose interpolates this password into PostgreSQL's connection URL. Keep the file out of Git and the build context.
2. Build and start the stack with `docker compose --env-file /path/to/deploy.env up -d --build --wait`. The backend uses `db` on the Compose network. `DATABASE_URL` in a worktree's local file is for host development.
3. Route HTTPS from the host reverse proxy to the published loopback port. Choose access controls before connecting the application to real data. The assignment demo uses synthetic employees.
4. Check the migration exit code and service health with `docker compose --env-file /path/to/deploy.env ps --all`. From the same host, run `pnpm smoke <web-port>` or verify HTTP and GraphQL from the proxy.

For updates, keep the Compose project name stable, back up PostgreSQL before schema changes, fetch the reviewed revision, and repeat the deploy and smoke check. Give the only full copy of persistent data a backup before removing any volume. A previous image can be redeployed if the applied schema remains compatible.
