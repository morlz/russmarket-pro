# Engineering guide

Read [AGENTS.md](../AGENTS.md) for feature planning, Git, review, and cleanup. These conventions adapt the patterns from the reference Nx projects to the Russmarket Pro workspace.

## Workspace ownership

| Location                   | Responsibility                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `apps/backend/src/`        | NestJS bootstrap, feature registration, GraphQL resolvers, and backend infrastructure |
| `apps/backend/prisma/`     | PostgreSQL data model and forward migrations                                          |
| `apps/frontend/src/pages/` | Vue routes, feature components, composables, and named GraphQL documents              |
| `libs/shared/graphql/`     | Generated GraphQL schema and client operation generation                              |
| `tools/`                   | Workspace scripts with their own Nx lint and type-check targets                       |
| `specs/`                   | User-facing contracts, Figma states, and acceptance criteria                          |

Put code in the smallest area that owns its behavior. Keep a Vue page, its route declaration, its typed props, and related hooks and tests together. Put GraphQL documents in the owning feature's `graphql/` directory. Place reusable visual components in the frontend's common components folder when a second feature needs them.

Use `libs/backend/feature/<domain>/` for a server feature that warrants an independent Nx dependency boundary. Keep its module, service, resolver, `inputs/`, and `models/` together. When adding a project, give it a meaningful name, Nx metadata and scope, environment, and type tags. Export its public contract from a named entry point such as `src/index.ts`. Keep server dependencies out of the browser and keep shared utilities independent of transport and presentation.

## TypeScript and Vue

- Use two spaces, single quotes, LF line endings, and a 120-column formatter. Omit semicolons and trailing commas in TypeScript. Keep related statements together and use a blank line when the purpose changes.
- Extend `tsconfig.base.json`. Enable strict null checks, exact optional properties, unchecked-index checks, exhaustive returns, and unused declarations checks. Vue also checks templates. Application targets skip dependency declaration checks to account for optional NestJS peers and router declaration compatibility. Handwritten TypeScript uses the same strict checks throughout.
- Name exported classes, types, components, and route files in PascalCase. Name values and functions in camelCase. Use `.module.ts`, `.service.ts`, `.resolver.ts`, `.input.ts`, and `.model.ts` on the server. Use `.hook.ts` and `useSomething` for Vue composables.
- Use named exports except where a Vue SFC or tool requires a default. Use `import type` for type-only dependencies. Nest classes used in decorator metadata are runtime imports. The backend uses Node ESM and writes `.js` on relative TypeScript imports.
- Narrow `unknown` at boundaries. Keep resolver, service, and UI contracts precisely typed. Prefer control-flow narrowing and typed inference over assertions. Use `computed` for derived UI state and keep workflow logic in the owning feature.
- Keep tests near the code they cover. Add tests for calendar arithmetic, draft operations, Prisma transactions, and cross-layer behavior where a regression can change what users see or save.

## Trace a feature from server to client

1. Add a Nest module with its service and resolver. Register the module in `AppModule`. Keep validation and transaction rules in the service and keep GraphQL decorators and argument binding in the resolver. Match the GraphQL and TypeScript nullability contracts.
2. Reuse `PrismaService` from `PrismaModule`. Make changes in `apps/backend/prisma/schema.prisma` and add a forward migration using the worktree database. Add the feature's resolver list to `apps/backend/src/graphql/write-schema.ts`.
3. Add a named GraphQL operation in the implementing Vue feature's `graphql/` directory. Run `pnpm nx run shared-graphql:generate`. It generates Prisma Client, compiles the API, and writes the schema from the registered resolvers. Codegen emits each operation's types and typed document in a sibling `__generated__` directory. For example, `graphql/ReadSchedule.graphql` produces `graphql/__generated__/ReadSchedule.generated.ts`. Shared input and enum types are generated once in `libs/shared/graphql/__generated__/types.ts` beside `schema.graphql`. Commit the schema and generated GraphQL TypeScript alongside their source changes. Remove the corresponding generated file when deleting or renaming an operation source.
4. Pass the generated document to the shared Apollo client from a typed Vue composable. Keep loading, error, retry, empty, and success states distinguishable. Register the lazy-loaded route in the central router.
5. Regenerate and stage the GraphQL schema and affected `__generated__` files before running `pnpm verify`. The command checks that the expected artifacts are tracked and match the regenerated contents. Verify feature behavior through the browser and real database. Compare layout and behavior to the named Figma states and check both locales.

Use `pnpm nx show project <name>` to inspect targets. The existing `workspaceReady` flow is a small end-to-end example across Nest, Prisma, generated GraphQL, and Vue.

## Dependency versions

Use the newest stable releases that work together. Check upstream peer ranges, shared tooling, and the actual build before updating the lockfile. The workspace uses the mainstream pnpm release channel and the current Node LTS. TypeScript 6 is the newest line supported by the current versions of NestJS GraphQL, Nx, and typescript-eslint. Apollo Server 5 requires GraphQL.js 16. Prisma ORM 7 is the stable release and supports the PostgreSQL 18 version used for local volumes and deploys.
