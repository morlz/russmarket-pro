# Employee shift scheduling specification

## Product scope

A scheduler can browse employee schedules, select and assign shifts, edit or clear shifts, and save or publish a schedule. The Vue client uses the NestJS GraphQL API. PostgreSQL stores the saved schedule, employees, and shift templates. Use synthetic employees for the assignment demo.

The supplied Figma assignment is the visual reference. Russian is the default and uses the Figma copy. English covers the same screens, actions, accessible labels, validation, and feedback. Keep locale choice across reloads. Keep employee names as supplied by the data. Repository instructions, code, and documentation use English. [Figma assignment and layers](https://www.figma.com/design/QVdDSEGTL1bWg7UmuPpoPe/%D0%A2%D0%B5%D1%81%D1%82%D0%BE%D0%B2%D0%BE%D0%B5-%D0%B7%D0%B0%D0%B4%D0%B0%D0%BD%D0%B8%D0%B5-%D1%80%D0%B0%D0%B7%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D1%87%D0%B8%D0%BA?node-id=0-1).

The assignment describes one scheduling workspace. Account management, employee administration, and notification delivery have no frames or behavior in the assignment. Use the provided sidebar shell and focus the demo on the shift schedule.

## Visual reference and states

The main desktop view has a pale CRM shell, left navigation with a collapse action, a back control above the page title, and Save and Publish at the top right. A white calendar card fills the center. A separate white card on the right contains the template list and two custom time fields. Match the source typography, alignment, surface colors, radii, borders, padding, row heights, and cell states at the reference's 1700 by 1024 desktop dimensions. See the [design measurements and browser acceptance](design-verification.md).

| Prototype step | Figma node | State to reproduce                                                                                          |
| -------------- | ---------- | ----------------------------------------------------------------------------------------------------------- |
| 8              | `2-5033`   | Empty week, search and view tabs, three templates, disabled assignment until selection, zero coverage       |
| 9              | `2-5206`   | Selected cells with blue tint and plus icons, dark toolbar with counts, Apply template, Clear, and Deselect |
| 10             | `2-5381`   | Assigned Day shifts with lavender cells and blue nonzero coverage                                           |
| 11             | `2-5554`   | Several template colors in the same week                                                                    |
| 12             | `2-5727`   | Additional selected cells with previous assignments intact                                                  |
| 13             | `2-5901`   | Custom start and end fields filled while cells are selected                                                 |
| 14             | `2-6075`   | Saturated blue custom shifts with updated totals. The canvas note calls for drag-and-drop                   |
| 15             | `2-6248`   | Compact month columns with duration labels and horizontal overflow                                          |

Use the Figma component samples for search, badge, button, employee row, calendar cell, assigned cell, and selection toolbar states. Keep calendar headers, employee names, and coverage aligned while scrolling. Preserve the schedule's controls and readable cell labels at narrower widths, with horizontal scroll confined to the calendar and the side panel placed below it when necessary. Use available space beside the calendar mode control for date navigation, which the assignment text requests. Place language selection in the CRM shell so the schedule's layout stays close to the reference. [Figma prototype](https://www.figma.com/proto/QVdDSEGTL1bWg7UmuPpoPe/%D0%A2%D0%B5%D1%81%D1%82%D0%BE%D0%B2%D0%BE%D0%B5-%D0%B7%D0%B0%D0%B4%D0%B0%D0%BD%D0%B8%D0%B5-%D1%80%D0%B0%D0%B7%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D1%87%D0%B8%D0%BA?node-id=2-5033&page-id=0%3A1).

## Interactions and acceptance

| ID    | Scenario                                       | Expected result                                                                                                                                                                                                                                                                        |
| ----- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SC-01 | Load the schedule                              | The weekly grid shows employees, assigned shifts, day headers, and coverage. Loading, errors with retry, and an empty roster are distinct states.                                                                                                                                      |
| SC-02 | Search by any part of an employee's full name  | Matching rows appear regardless of case. Empty search restores the full roster. Coverage represents the schedule and remains stable while filtering.                                                                                                                                   |
| SC-03 | Change period or switch between week and month | Previous and next move by the selected period. Weeks start Monday. The mode toggle keeps the current date in view. Include every date in the month and show compact durations. Keep unsaved edits across period navigation. Store the date and mode in the URL for reload and sharing. |
| SC-04 | Select a cell, multiple cells, or a range      | Highlight the actual selection. The toolbar reports cell, employee, and day counts. Deselect clears selection and Clear removes shifts only from selected cells. Support pointer and keyboard input.                                                                                   |
| SC-05 | Assign a Morning, Day, or Evening template     | Pick a template from a cell, the selection toolbar, or the side panel. The selected cells immediately show the reusable template's times and duration. Templates remain available after use.                                                                                           |
| SC-06 | Open quick assignment from a date header       | A menu lists the three templates and makes the target clear. Apply to selected employees on that date if any are selected in its column. Otherwise apply to visible employees with empty cells on that date, with the target count shown before applying.                              |
| SC-07 | Apply a custom shift or edit a shift           | With one or more selected cells, enter a valid start and end time and apply. Valid edits replace the selected assignments in the draft. Invalid or equal times show feedback and preserve the prior draft.                                                                             |
| SC-08 | Drag a template or an assigned shift           | Dropping a template assigns a copy to the target. Dragging an assigned shift moves it to an empty target and clears its source. Cancelled or invalid drops preserve both cells. Provide equivalent keyboard actions.                                                                   |
| SC-09 | Assign or clear shifts                         | The affected date's coverage updates immediately. Count assigned employees once per date. Zero uses the reference's pale red state. Positive counts use pale blue. Week shows time range and duration. Month shows duration with full details available on focus or inspection.        |
| SC-10 | Save edits and reload                          | Persist all edited cells, including clears, atomically. Failed saves retain local edits and show retry feedback. A stale revision produces a conflict and keeps the unsaved draft visible.                                                                                             |
| SC-11 | Publish a saved draft                          | Save must succeed before Publish is available. Publish changes the saved record's status and timestamp. It creates no separate snapshot. Saving changed cells after publication returns the schedule to draft. Repeated publish requests have the same effect as the first.            |
| SC-12 | Switch between Russian and English             | Dates, labels, validation, coverage descriptions, and accessible names follow the chosen locale. Selection, date, and unsaved edits survive the switch. The Russian mode matches the supplied design.                                                                                  |
| SC-13 | Fill sample data or open the source repository | The footer can fill the displayed week or month for the full roster with rotating templates. Preserve saved assignments and pending edits, including clears. Use Save to persist the result. The footer links to the GitHub repository in a new tab.                                   |
| SC-14 | Visit the workspace status page                | Open it from the scheduler or directly at `/status` and see the same layout. Show loading, connected, and failed states. Retry can recover after a failed query. The status page links to the scheduler. Unrecognized page URLs redirect to the scheduler.                             |

## Data and contract

- Use `Employee`, `ShiftTemplate`, `Schedule`, and `Shift` as the main server concepts. Enforce one shift per schedule, employee, and calendar date in PostgreSQL. Store a calendar date as a date, with date-only `YYYY-MM-DD` values at the API. Store start and end as minute offsets in the local workday. A lower end time denotes next day. Count the shift on its starting date.
- The default template times come from the template cards in Figma. Morning runs 07:00–15:00, Day 10:00–18:00, and Evening 15:00–23:00. Compute duration and counts from actual values, including when the mockup contains placeholder labels or mismatched arithmetic.
- Resolve the roster, template definitions, revision, publication state, and shifts for an inclusive visible range through `schedule(from, to)`. Return regular typed GraphQL fields. Keep input date ranges bounded to a calendar month of data, with enough room for a week spanning two months.
- `saveSchedule` takes an expected revision and a batch of cell changes, with an explicit delete or upsert for each cell. Validate dates, employee IDs, templates, time boundaries, and duplicate keys before writing. Apply changes and the revision update in one database transaction. Translate expected validation and revision failures into stable error codes for the editor.
- `publishSchedule` takes the expected saved revision, marks that schedule published, and returns its new revision and publication metadata. Record only the current saved state. Maintain a local draft overlay in Vue until Save succeeds.

## Boundary and recovery rules

- Allow calendar dates from `0001-01-01` through `9999-12-31`. Disable directions with no reachable period. Reveal a different anchor within the same displayed period without clearing the loaded grid or fetching the same date interval again.
- Keep a move active until the user chooses an empty destination or cancels it. Disable competing edits and writes during a move. Restore cell focus when cancelling or closing a cell picker, and restore search focus when clearing the filter. Numeric template shortcuts apply within the calendar editor.
- Use the browser's unsaved-changes prompt for reload or document navigation while editing or waiting for a write. Keep the displayed interval consistent with its saved snapshot. Queue new-period reads during a write and disregard superseded reads.
- Bound GraphQL requests to 15 seconds. If a write cannot be confirmed, retain edits until the server confirms them. A conflict requires a refresh before editing or writing again. Drop an override only when the freshly read value matches it, including cleared cells. Keep changes for dates outside the refreshed range.
- Report the workspace as ready when the migrated default schedule exists and the roster, template, and shift tables are readable. The status page cancels obsolete checks on navigation and can retry after a failure. Retry keeps focus on the status message.

## Quality and release acceptance

- Compare desktop screenshots against the reference for empty week, selected cells, mixed shifts, custom shift entry and result, and month mode. Check both locales and narrower widths, with keyboard focus visible and the calendar operable without a mouse.
- Measure scrolling, selection, and drag feedback using a 60 Hz Chromium viewport and a filled 31-day fixture. Record the hardware and viewport, and verify that interactions sustain at least 60 FPS against the 16.7 ms frame budget. Check the same workflows on supported browsers and device classes before claiming coverage for them.
- Verify end-to-end that a user can create, edit, clear, save, reload, and publish using the real GraphQL API and PostgreSQL. Verify the deployment starts with migrations and survives a service restart with its database volume.
- The assignment submission calls for a GitHub source link and a working demo URL. Use synthetic data and deploy to the chosen host when a target is provided. The Compose deployment should run behind a TLS proxy with appropriate access controls for any real data.
