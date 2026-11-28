# Russmarket Pro

Employee shift scheduling with Vue, NestJS GraphQL, Prisma, and PostgreSQL in an Nx workspace. The foundation starts both applications and verifies the database connection through GraphQL. The scheduler's requirements and delivery sequence are tracked in the [specification](specs/shift-scheduling.md) and [implementation plan](specs/implementation-plan.md).

## Run locally

Install the Node version in `.node-version`, the pnpm version in `package.json`, and Docker with Compose v2.

An older pnpm launcher may fail to switch to the newer native pnpm on Windows. Install the pinned version directly or invoke it locally with `npm exec --yes --package=pnpm@12.23.0 -- pnpm` followed by the command.

```sh
pnpm install --frozen-lockfile
pnpm env:setup
pnpm db:up
pnpm db:migrate
pnpm dev
```

Open the frontend URL printed by Vite. The workspace status page reports when the browser can query PostgreSQL through the API. Stop the development servers with Ctrl+C and the local database with `pnpm db:stop`. The worktree's PostgreSQL volume retains its data.

## Check and deploy

- Run `pnpm verify` for formatting, the file length limit, lint, strict type checks, builds, unit tests, and schema reproducibility.
- Run `docker compose up -d --build --wait` after generating the environment. Open the Compose web port printed by `pnpm env:setup`. Run `pnpm smoke` to check the frontend, same-origin GraphQL, and the database.
- Use the [deployment guide](docs/deployment.md) for packaging, host configuration, and upgrades. See [worktree setup](docs/worktrees.md) for parallel feature development and the [engineering guide](docs/engineering.md) for source organization and conventions.
