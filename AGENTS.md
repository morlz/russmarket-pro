# Russmarket Pro agent instructions

## Plan and coordinate

- Read the [project specification](specs/shift-scheduling.md), [implementation plan](specs/implementation-plan.md), and [engineering guide](docs/engineering.md) before changing behavior. Follow any more specific `AGENTS.md` files in the area you change.
- Write a plan before implementing each feature. Define the user-visible outcome, affected public contracts, verification, and dependencies. Resolve routine decisions independently. Ask the user in one batch when unresolved choices materially affect the outcome or require their decision.
- Give each feature a fresh Git worktree and a dedicated `feature/<name>` branch based on current `origin/dev`. Keep the primary checkout available for integration. Give an agent its own files, worktree, and runtime when delegating. Use subagents in parallel for independent features when available. Start dependent work after its upstream contract is ready.
- Record user decisions and recurring corrections in the owning project file so future agents can apply them. Put rules in this file or the engineering guide, product decisions in specs, and architectural decisions in the relevant design record. Keep these records current and exclude credentials and personal information.

## Git and review

- Run `git fetch origin` at the start, on resume, and before integrating or pushing. When `origin/dev` advances, update a clean local `dev` with `git pull --ff-only` and integrate the new base into your feature promptly. Rebase unpublished feature commits. Merge `origin/dev` into an already-published feature branch when rebasing would require rewriting remote history. Rerun affected checks.
- Check the worktree status before switching or integrating. Preserve other agents' changes. Never run `git stash` or force-push. Coordinate changes to shared contracts and generated artifacts with their owners.
- Commit completed work on the feature branch. After review and all feature-specific checks pass, run [`pnpm worktree:merge`](docs/worktrees.md#complete-a-feature) automatically from that worktree. The command verifies the committed feature, publishes it to `origin`, and integrates it into `dev`. It squashes unpublished feature commits and preserves published branch history. If `dev` advances first, update the feature, recheck it, and retry.
- Review every completed feature. Use a fresh subagent for code review when available. Review the behavior and any relevant design, accessibility, performance, migration, or deployment criteria. Fix every finding and repeat the affected review and checks until they pass. Perform the review directly when a fresh reviewer is unavailable.
- Keep `dev` working and deployable. Merge only complete, reviewed changes with passing checks. Synchronize against `origin/dev` again before merging and pushing. Update local `dev` when you integrate into remote `dev`.
- After integrating a feature, deploy the updated `dev` revision to the hosted demo using the [deployment guide](docs/deployment.md#hosted-demo). Verify public health and the affected behavior before reporting completion.

## Architecture and code

- Keep the workspace production-ready. Fix defects, architecture problems, and technical debt discovered in the area you touch. Give larger independent fixes their own planned feature or repair branch so they can be reviewed and delivered without destabilizing the current change.
- Use English for code, identifiers, comments, specs, documentation, and operational messages. Keep Russian product copy in the Russian locale resources. The application supports both Russian and English and defaults to Russian for the supplied design.
- Use strict TypeScript throughout. Use typed public contracts, narrow `unknown` data at the boundary, and keep `any` and unchecked casts out of handwritten code. Omit TypeScript semicolons. Keep statements for one step together and leave one blank line between steps with different purposes.
- Use the newest stable versions that satisfy the workspace's dependency and runtime compatibility constraints. Verify current releases and peers before changing a pin, and regenerate and test the lockfile with the pinned package manager.
- Review a file approaching 350 lines for extraction by responsibility before adding behavior. Handwritten files have a hard cap of 500 lines. Split along domain, feature, transport, policy, or presentation boundaries. Keep cohesive tests beside their owner. Avoid meaningless wrappers and unrelated helper collections. Do not evade the cap with minification, dense one-line blocks, or generated-looking handwritten code.
- Generated code and schemas, lockfiles, forward migrations, vendored assets, and opaque workflow JSON are exempt from the line cap. Keep these artifacts isolated and regenerate generated files from their sources.
- Keep the generated GraphQL schema, shared types, and per-operation documents in Git beside their sources. Stage the regenerated artifacts with their source changes so fresh checkouts contain the `__generated__` folders.
- Keep all interface interactions at 60 FPS or better on supported devices. Measure the interaction affected by a change, including pointer movement, scrolling, selection, dragging, or transitions as applicable. Use the reference scenarios in the spec for visual and behavioral acceptance.
- Keep secrets in environment variables or untracked secret files. Never commit `.env`, generated credentials, or secrets in fixtures, logs, builds, or docs. A tracked `.env.example` may list names and safe examples.
- Update the project specs and documentation with the change. Check documented commands against the actual entry points and update acceptance criteria when behavior changes.

## Worktree isolation and cleanup

- Use the [worktree setup](docs/worktrees.md) for a worktree's own `.env`, ports, Compose project, and PostgreSQL volume. Run from the owning worktree and keep Git operations scoped to it.
- Keep the generated Prisma Client available in worktrees used for editing. It supplies the backend TypeScript types.
- Keep temporary files under `<project root>/tmp/<task>`. Stop task-owned writers when done. Clean verified disposable scratch and unneeded transient outputs created for this task. Preserve deliverables, persistent data, shared dependencies and caches, unrelated work, and Graphify.
- Before removal, resolve and inventory the exact absolute task path. Check that it belongs to this task, contains no tracked or unrelated changes, and has no active operating-system process or other active chat using it. Check all ancestors and descendants for reparse points. Preserve any target with unverified ownership or consumers. Never remove a parent scratch directory or traverse a link during cleanup.
- Remove clean temporary Git worktrees with `git worktree remove <absolute-path>` after confirming their commits remain reachable. Preserve branches. On Windows, use native PowerShell `Remove-Item -LiteralPath <absolute-path> -Recurse -ErrorAction Stop` for verified ordinary task directories. Use no forced deletion or permission changes. Verify path absence and Git registration afterwards. Report any blocker and only observed reclaimed bytes.
