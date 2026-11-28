# Schedule API contract

The scheduler works with one workspace. A range query reads the roster, templates, assignments, and saved revision in a consistent database snapshot. The editor keeps changes locally until Save. Publish applies to the saved revision.

## GraphQL shapes

```graphql
extend type Query {
  schedule(from: String!, to: String!): ScheduleView!
}

type Mutation {
  saveSchedule(input: SaveScheduleInput!): ScheduleRevision!
  publishSchedule(input: PublishScheduleInput!): ScheduleRevision!
}

type Subscription {
  scheduleChanges: ScheduleRevision!
}

type ScheduleView {
  id: ID!
  revision: Int!
  publishedAt: String
  employees: [ScheduleEmployee!]!
  templates: [ScheduleShiftTemplate!]!
  shifts: [ScheduleShift!]!
}

type ScheduleEmployee {
  id: ID!
  fullName: String!
  role: ScheduleEmployeeRole!
  weeklyHours: Int!
  avatarKey: String
}

enum ScheduleEmployeeRole {
  AGENT
}

type ScheduleShiftTemplate {
  id: ID!
  kind: ScheduleTemplateKind!
  startMinute: Int!
  endMinute: Int!
}

enum ScheduleTemplateKind {
  MORNING
  DAY
  EVENING
}

type ScheduleShift {
  employeeId: ID!
  date: String!
  startMinute: Int!
  endMinute: Int!
  templateId: ID
}

type ScheduleRevision {
  revision: Int!
  publishedAt: String
}

input SaveScheduleInput {
  expectedRevision: Int!
  changes: [ShiftChangeInput!]!
}

input ShiftChangeInput {
  action: ShiftChangeAction!
  employeeId: ID!
  date: String!
  templateId: ID
  startMinute: Int
  endMinute: Int
}

enum ShiftChangeAction {
  UPSERT
  CLEAR
}

input PublishScheduleInput {
  expectedRevision: Int!
}
```

## Validation and persistence

- Dates use `YYYY-MM-DD` and the query includes both endpoints. Accept one to 31 calendar dates. Order the roster and the three standard templates consistently.
- Pass a nonnegative saved revision and at most 500 distinct cell changes per Save. A template upsert supplies its template ID and the server copies the stored times. A custom upsert supplies both minute offsets from zero to 1439, with different endpoints. A clear supplies the employee and date only. Reject unknown employees, templates, duplicate keys, and mixed assignment fields.
- Check the saved revision under a row lock in the same transaction as the cell changes. The first explicit Save can persist an empty draft. An effective change to presence, template ID, or times increments the revision and clears its publication timestamp. After the first Save, reapplying identical shifts or clearing empty cells preserves the revision and publication timestamp. Stale revisions still conflict for such requests.
- Publish requires a saved revision and sets an ISO timestamp on the same record. Publishing increments the revision once. A replay for the current published revision or its immediately preceding draft revision returns the existing publication.
- Return `BAD_USER_INPUT` for invalid application inputs and `SCHEDULE_CONFLICT` for a stale revision. The editor can keep pending cell changes visible while resolving a conflict.
- Store the schedule, roster, three template definitions, and shift assignments in PostgreSQL. The demo initializes one workspace with a synthetic roster and an empty schedule. Existing drafts and saved shifts survive application startup and migration reruns.

## Live revisions

Subscribe to `scheduleChanges { revision publishedAt }` on `/graphql` with the `graphql-transport-ws` WebSocket subprotocol. A subscription starts with the stored revision. Effective Save and Publish operations notify subscribers after the transaction commits. The stream can coalesce changes to the latest revision and sends the current state on reconnect. Read the displayed dates with `schedule(from, to)` after a newer revision.

See the [live revision plan](schedule-subscriptions.md) for editor behavior and verification.

## Deployment and verification

The forward Prisma migration creates the roster, templates, and date-keyed shifts, then adds the demo rows. The Compose migration service applies it before the API starts. Recreating the API container or running `pnpm db:migrate` again preserves edits and publication on the existing PostgreSQL volume.

Run `pnpm nx run backend:test` for input and calendar range cases. To run the GraphQL transaction checks, apply the migrations to a fresh disposable PostgreSQL database, set `SCHEDULE_TEST_DATABASE_URL` to that database, and run `pnpm nx run backend:test-integration`. This suite writes schedule changes and requires a fresh test database for each run.
