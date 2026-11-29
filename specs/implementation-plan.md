# Shift scheduler implementation plan

The [product specification](shift-scheduling.md) defines the behavior and Figma frames. Deliver complete, tested changes to `dev` following [AGENTS.md](../AGENTS.md).

| Milestone                           | Deliverable and boundaries                                                                                                                                                                                                                                                                                                                             | Verification                                                                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Workspace foundation             | Set up Git and Nx. Create `apps/backend` with NestJS code-first GraphQL and Prisma/PostgreSQL. Create `apps/frontend` with Vue, Vue Router, and typed GraphQL operations. Add reproducible generation, strict checks, per-worktree setup, and Compose with a migration service.                                                                        | A clean install builds both apps. The Vue client reports readiness through GraphQL after a live Prisma query. Check two isolated environments and run the full Compose stack locally.               |
| 2. Schedule read and calendar shell | Add PostgreSQL models and synthetic fixtures, typed range query, and initial calendar route. Build the CRM shell, reusable design tokens, the employee column, period and search controls, the template panel, and the calendar grid. Provide Russian and English resources. Backend and UI can proceed in parallel once the query contract is agreed. | Apply migration and seed on an empty database. Open the empty week, search, navigate across dates, switch views and languages, and compare the default desktop state with prototype steps 8 and 15. |
| 3. Draft editing                    | Add selection and keyboard behavior, template and date-header assignment, custom time edits, clear and deselect, drag-and-drop, and coverage. Keep pure calendar and draft operations with their owners.                                                                                                                                               | Cover SC-04 through SC-09 and compare prototype steps 9–14. Measure scroll, selection, and dragging on a filled month.                                                                              |
| 4. Save and publish                 | Implement transactional save with revision checks, persisted publish status, and draft feedback. Wire both actions through generated operations. Backend mutation work can start once the schedule data model and input contract are stable.                                                                                                           | Verify save and rehydration, invalid batches, conflicts, network failures, repeat publish, and saving changes after publishing. Check database retention after service restart.                     |
| 5. Acceptance and packaging         | Review code, UX, accessibility, localization, performance, and deployment. Fix findings and re-run the affected checks. Document the demo and provide GitHub and deployment details.                                                                                                                                                                   | Verify the full SC-01 through SC-12 matrix using a Compose deployment. Capture visual comparisons and measured performance. Confirm source and demo links before submitting the assignment.         |

## Implementation choices

- Use the same GraphQL endpoint path in development and Compose. Generate the client operation types from the NestJS schema before frontend build and type-check. Keep source documents beside their implementing Vue features.
- Use PostgreSQL constraints and Prisma transactions to protect saved schedules. Keep unsaved calendar operations in Vue and derive coverage from the same effective assignments that the grid renders.
- Begin with synthetic employees and one schedule. Use an idempotent demo seed so updates never reset saved shifts. Use Figma's supplied visual assets where permission and access allow. Use approved or synthetic replacements for any demo portraits that cannot be reused and record the substitution during visual review.
- The initial calendar can open on the current week. Use a fixed Monday-first range in visual fixtures so screenshots are reproducible. Choose intervals with a half-open internal representation and map the public inclusive query at the API boundary.
- Keep feature worktree environments separate. Run contract checks and end-to-end tests against their own local Postgres and Compose services before integration.

## Hosted demo follow-up

1. Add a bilingual footer to the scheduler with sample fill and the GitHub repository. Generate shifts from existing templates for the displayed period and full roster. Preserve saved assignments and pending edits, including clears. Use the existing draft and Save flow.
2. Keep the selected date and calendar mode in the URL so they survive reload. Give the status page consistent base styles across entry points and route unrecognized page URLs to the scheduler.
3. Exercise both pages on the hosted demo and the complete scheduling workflow against an isolated PostgreSQL workspace. Verify desktop and narrow layouts, both locales, the footer, draft limits, recovery paths, and Save and Publish. Review the changes, merge into `dev`, and verify the same release on Rig12.

## Scheduling edge cases

1. Limit reads to the interval shown by the calendar. Defer period reads during Save or Publish and discard superseded reads. Reconcile authoritative revisions while retaining pending edits that still differ. Set a request deadline and allow retry without discarding the draft.
2. Guard unsaved changes on browser reload and navigation. Disable movement beyond supported dates. Keep keyboard moves exclusive and cancellable. Restore focus after clearing search, closing pickers, or cancelling a move. Limit numeric shortcuts to the editor.
3. Check that the migrated scheduling workspace exists before declaring readiness. Keep the current GraphQL and PostgreSQL contracts. Exercise the mixed Save and Publish race in the integration suite.
4. Verify delayed responses, failure recovery, date boundaries, focus and layout, draft capacity, and sample fill. Run the full checks and browser tests against an isolated Compose workspace, then verify the live update with read-only requests.

## Colocated GraphQL code generation

1. Replace the central client preset with the near-operation-file preset and typed document generation. Generate each operation in the `__generated__` directory beside its source document. Generate shared input and enum types once beside the canonical schema.
2. Update client imports, Nx outputs, and ignore rules. Keep the GraphQL schema and existing operations compatible.
3. Verify generation from a fresh worktree, the resolved toolchain pins, and the full workspace checks.

## GraphQL artifacts in fresh checkouts

1. Track the generated GraphQL documents and types beside their sources so a fresh checkout contains all three `__generated__` directories. Keep the existing near-operation-file preset and GraphQL contracts.
2. Extend `pnpm verify` to check the staged schema, shared types, and per-operation outputs after generation. Report missing outputs, generated files without a source, and outdated contents.
3. Check the artifact guard against missing, stale, and orphaned outputs. Fast-forward the main checkout without running Codegen there, confirm all six files appear from Git, and deploy the verified revision.

## Automatic worktree integration

1. Make `pnpm worktree:merge` the completion step for a reviewed feature worktree. Check that its committed state is clean and includes current `origin/dev`, then run `pnpm verify` on that exact revision.
2. Squash unpublished feature history and preserve published branch history. Publish the reviewed feature and its integration commit together with an atomic fast-forward push. If `dev` advanced, update the feature and verify the new result before retrying. Fast-forward the clean local `dev` checkout after publication.
3. Exercise fast-forward, squash, repeat runs, failed checks, pending Git operations, dirty checkouts, and competing updates against an isolated Git remote. Run the workspace checks, use the completion command to integrate this change, and deploy the merged revision to the hosted demo.

## Prisma types on first install

1. Generate the backend Prisma Client when installing development dependencies so the editor and standalone TypeScript compiler can resolve the database types immediately. Keep the existing schema and generated module locations.
2. Include the Prisma configuration and schema in the Docker dependency stage that runs the same install. Keep the generated client in active worktrees for editing and type checks.
3. Verify a fresh install without a database URL, run the standalone backend, frontend, and tools type checks, and exercise the Docker build. Integrate the verified revision and check the hosted demo after deploying it.
