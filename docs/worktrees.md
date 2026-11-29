# Isolated feature worktrees

Each feature owns a branch, checkout, environment, database, and development ports. Start from current `origin/dev`. Use a managed Codex worktree when available and create its feature branch in that checkout. The Git equivalent from the primary checkout is as follows.

```sh
git fetch origin
git worktree add -b feature/calendar tmp/calendar origin/dev
cd tmp/calendar
pnpm install --frozen-lockfile
pnpm env:setup
pnpm db:up
pnpm db:migrate
pnpm dev
```

`pnpm env:setup` creates a worktree-local ignored `.env` with a generated password, a distinct Compose project name, and free loopback ports for Vite, Nest, PostgreSQL, and the Compose web server. It checks port assignments in sibling worktrees and never overwrites an existing file. A new environment at a reused path receives a new project name and volume. Use `pnpm env:setup --dry-run` to see a prospective configuration without writing credentials. The port and Compose project are reported without revealing the database password.

Run local commands in a fresh shell from the owning worktree. Shell environment variables take precedence over `.env`. Keep `COMPOSE_PROJECT_NAME`, `DATABASE_URL`, `POSTGRES_PASSWORD`, and the port variables unset in that shell so every command uses the owning worktree's configuration.

Compose uses the project name to scope networks, containers, image tags, and the database volume. Worktrees have separate `node_modules` directories, Nx cache, build outputs, and Prisma client. Installing development dependencies generates the Prisma client without connecting to PostgreSQL. Keep it available while editing the worktree so the backend TypeScript imports resolve. Each checkout includes the tracked GraphQL outputs beside their sources. pnpm can reuse its package download store safely.

When `origin/dev` advances, integrate it in your own worktree and re-run the affected checks.

```sh
git fetch origin
git rebase origin/dev
```

For a published feature branch, use `git merge origin/dev` when rebasing would require a force push. Preserve other worktrees and never stash their edits. Coordinate shared contract changes and deliver one reviewed feature at a time to `dev`.

## Complete a feature

After the feature is committed, independently reviewed where available, and passes its feature-specific checks, run the completion command from its own clean `feature/*` worktree.

```sh
pnpm worktree:merge
```

The command fetches `origin/dev`, checks that the feature includes it and has no Git operation in progress, and runs `pnpm verify` against the committed tree. It publishes the feature branch and its integration commit in one atomic Git push. A one-commit feature can fast-forward `dev` directly. The command publishes longer unpublished histories as a single commit and updates their local feature branch after the push succeeds. An already published feature keeps its branch history and enters `dev` as one commit. The command fast-forwards the local `dev` checkout when it is clean.

If `dev` has advanced, integrate its latest changes into the feature, rerun the affected review and checks, and retry the command. A non-fast-forward rejection leaves the remote branches intact. A dirty local `dev` checkout needs to be synchronized once its edits are resolved. Run the completion command only for the finished worktree.

After integration, deploy the updated `dev` revision using the [hosted demo procedure](deployment.md#hosted-demo) and verify the public site.

Stop task-owned processes and Compose services before retiring a worktree. `pnpm db:stop` preserves data. Follow the cleanup checks in [AGENTS.md](../AGENTS.md) before removing the exact Git worktree. Retain databases, credentials, and other state needed for continued work.
