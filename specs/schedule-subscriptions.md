# Live schedule revisions

The scheduler subscribes to the saved workspace revision over the same-origin GraphQL endpoint. When another tab saves or publishes, a clean editor reloads its displayed period. A tab with pending edits keeps its draft and asks the user to refresh it against the new revision. If that refresh fails, the editor keeps the existing grid and pending shifts visible while the user retries.

## Implementation plan

1. Add `scheduleChanges` to the NestJS GraphQL schema. Reuse `ScheduleRevision` for the revision and publication timestamp. Signal PostgreSQL when a Save or Publish transaction increments the revision. A no-op Save and an idempotent Publish keep the same revision.
2. Share one PostgreSQL listener per backend process while subscriptions are active. Establish the listener before reading the revision and repeat that sequence after reconnecting. Emit the latest committed revision to subscribers and coalesce intermediate updates when delivery falls behind.
3. Route subscriptions through a lazy `graphql-transport-ws` connection and retain the HTTP deadline for queries and mutations. Use a colocated generated subscription document. Track the newest announced revision while reads or writes are pending. Reuse the existing conflict flow and compare a refresh with the latest announcement before dropping matching draft entries.
4. Forward WebSocket upgrades through Vite and the production NGINX container. Verify initial state, cross-instance notifications, no-op mutations, catch-up, cancellation, and both clean and dirty editors. Deploy the backend and frontend together against the existing database schema and confirm the public WebSocket endpoint.

## Verification

- Run `pnpm verify` for the schedule editor tests and the schema, build, and type checks. Run `pnpm exec graphql-codegen --config libs/shared/graphql/codegen.ts --check` after generating the client artifacts.
- Run the [transaction integration suite](schedule-api.md#deployment-and-verification) on a disposable database. It verifies two API instances, no-op mutations, shared listener cleanup, and catch-up after PostgreSQL listener loss and API restart.
- Open the same week in two browser contexts against the [local Compose deployment](../docs/deployment.md#local-deployment). Save and publish in one context and confirm the other updates. Make unsaved edits in one and save from the other. Confirm the dirty editor retains its shifts through conflict refresh and a failed read, then allows Save after a successful retry.
- Interrupt one browser's subscription during a Save in the other. Confirm the disconnected editor receives the missed revision after reconnecting. Check the initial revision through both the Vite and Compose proxy and through the public HTTPS deployment.
