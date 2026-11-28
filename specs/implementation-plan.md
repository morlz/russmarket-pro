# Shift scheduler implementation plan

The [product specification](shift-scheduling.md) defines the behavior and Figma frames. Deliver complete, tested changes to `dev` following [AGENTS.md](../AGENTS.md).

| Milestone | Deliverable and boundaries | Verification |
| --- | --- | --- |
| 1. Workspace foundation | Set up Git and Nx. Create `apps/backend` with NestJS code-first GraphQL and Prisma/PostgreSQL. Create `apps/frontend` with Vue, Vue Router, and typed GraphQL operations. Add reproducible generation, strict checks, per-worktree setup, and Compose with a migration service. | A clean install builds both apps. The Vue client reports readiness through GraphQL after a live Prisma query. Check two isolated environments and run the full Compose stack locally. |
| 2. Schedule read and calendar shell | Add PostgreSQL models and synthetic fixtures, typed range query, and initial calendar route. Build the CRM shell, reusable design tokens, the employee column, period and search controls, the template panel, and the calendar grid. Provide Russian and English resources. Backend and UI can proceed in parallel once the query contract is agreed. | Apply migration and seed on an empty database. Open the empty week, search, navigate across dates, switch views and languages, and compare the default desktop state with prototype steps 8 and 15. |
| 3. Draft editing | Add selection and keyboard behavior, template and date-header assignment, custom time edits, clear and deselect, drag-and-drop, and coverage. Keep pure calendar and draft operations with their owners. | Cover SC-04 through SC-09 and compare prototype steps 9–14. Measure scroll, selection, and dragging on a filled month. |
| 4. Save and publish | Implement transactional save with revision checks, persisted publish status, and draft feedback. Wire both actions through generated operations. Backend mutation work can start once the schedule data model and input contract are stable. | Verify save and rehydration, invalid batches, conflicts, network failures, repeat publish, and saving changes after publishing. Check database retention after service restart. |
| 5. Acceptance and packaging | Review code, UX, accessibility, localization, performance, and deployment. Fix findings and re-run the affected checks. Document the demo and provide GitHub and deployment details. | Verify the full SC-01 through SC-12 matrix using a Compose deployment. Capture visual comparisons and measured performance. Confirm source and demo links before submitting the assignment. |

## Implementation choices

- Use the same GraphQL endpoint path in development and Compose. Generate the client operation types from the NestJS schema before frontend build and type-check. Keep source documents beside their implementing Vue features.
- Use PostgreSQL constraints and Prisma transactions to protect saved schedules. Keep unsaved calendar operations in Vue and derive coverage from the same effective assignments that the grid renders.
- Begin with synthetic employees and one schedule. Use an idempotent demo seed so updates never reset saved shifts. Use Figma's supplied visual assets where permission and access allow. Use approved or synthetic replacements for any demo portraits that cannot be reused and record the substitution during visual review.
- The initial calendar can open on the current week. Use a fixed Monday-first range in visual fixtures so screenshots are reproducible. Choose intervals with a half-open internal representation and map the public inclusive query at the API boundary.
- Keep feature worktree environments separate. Run contract checks and end-to-end tests against their own local Postgres and Compose services before integration.
