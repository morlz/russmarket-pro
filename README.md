# Russmarket Pro

Employee shift scheduling with Vue, NestJS GraphQL, Prisma, and PostgreSQL in an Nx workspace. Browse a week or month, assign and edit shifts, track daily coverage, and save or publish the schedule. Russian is the default and English is available in the sidebar. See the [specification](specs/shift-scheduling.md), [API contract](specs/schedule-api.md), and [implementation plan](specs/implementation-plan.md).

The [public demo](https://pro.russmarket.moonlightentry.space/) uses a synthetic roster and an editable shared schedule. Use **Fill sample data** at the bottom of the scheduler to add example shifts to the displayed period before saving. The footer also links to the source repository.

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

Installing development dependencies generates the Prisma Client for backend TypeScript. After a schema change, run `pnpm nx run backend:prisma-generate` to refresh the client in your editor.

Open the frontend URL printed by Vite. The first migration run initializes a synthetic roster and reusable templates. The scheduler opens on the current week. For a fixed reference week use `/?date=2026-06-01&view=week`. The database readiness page is at `/status`.

Stop the development servers with Ctrl+C and the local database with `pnpm db:stop`. The worktree's PostgreSQL volume retains its data.

## Check and deploy

- Run `pnpm verify` for formatting, the file length limit, lint, strict type checks, builds, unit tests, and schema reproducibility.
- Run `docker compose up -d --build --wait` after generating the environment. Open the Compose web port printed by `pnpm env:setup`. Run `pnpm smoke` to check the frontend, same-origin GraphQL, and the migrated schedule.
- Compare the scheduler to the supplied reference using the [design measurements and browser acceptance](specs/design-verification.md).
- Use the [deployment guide](docs/deployment.md) for packaging, host configuration, and upgrades. See [worktree setup](docs/worktrees.md) for parallel feature development and the [engineering guide](docs/engineering.md) for source organization and conventions.
