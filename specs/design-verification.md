# Calendar design reference and acceptance

The prototype’s desktop reference is 1700 by 1024 pixels. Its initial week is frame `2-5033`. The [scheduler specification](shift-scheduling.md) maps the remaining states.

## Measured reference

| Element        | Reference                                                                                                |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| CRM shell      | 280 px sidebar, 30 px main inset, #f2f3f7 background, #dedee3 divider                                    |
| Header         | 40 px back button, 32 px title box and medium weight, 48 px actions                                      |
| Work area      | Top at 160 px, 8 px gap between the calendar and 335 px templates card                                   |
| Calendar       | White surface, 20 px radius and 12 px padding, 48 px filter controls, 220 px employee column, 72 px rows |
| Employee cell  | 40 px portrait, 16 px name, 12 px secondary line, striped row fill #f8f9fb                               |
| Calendar cells | Empty dashed line #eeeef1, compact month columns around 64 px, sticky header and coverage                |
| Buttons        | Primary #5b7dec, subtle #e8edfc with #1c4ae5 text, active mode and selection rail #3c3c43                |
| Templates      | #f2f3f7 surface with #bbc9f7, #c8adff, and #b2eeeb left accents                                          |
| Coverage       | Empty date #fbe5e5 with #dc2626 text, occupied dates switch to pale blue                                 |

The calendar derives durations and coverage from saved or pending assignments. It uses correct weekday and duration values where the reference has placeholder text. Date navigation and language selection support workflows that the assignment requests beyond the static screen states.

Inter is bundled locally for consistent Latin and Cyrillic rendering. The reference hues guide the palette. The Save and custom shift fills, template duration text, and zero coverage text use deeper shades for readability.

The demo ships eight synthetic portraits in `apps/frontend/public/avatars/`. They follow the reference's scale, placement, and individual color balance. The browser prevents exporting the individual Figma media. The built-in image generator produced one contact sheet, then the build inputs were packaged as independent 80 by 80 WebP files for 40 px rendering at up to twice pixel density.

<details>
<summary>Portrait generation prompt</summary>

Create one photorealistic contact sheet for an employee scheduling demo. Eight distinct entirely fictional adult office-worker avatars, in an exact four-column, two-row grid, read left to right. The outer canvas touches the tiles. All tiles are equally sized, with no gutters, decorative frames, or labels. Each tile is a natural close-cropped head-and-shoulders profile photo with its face centered horizontally and vertically so a square center crop works. Keep the eyes and all essential facial features well away from tile seams. Office lighting, restrained contrast and a pale neutral wall, varied and natural camera angles, realistic candid photographs. Top row: woman in her thirties with hair tied back and a gray jacket; young man with round glasses and a tan blazer; young East Asian woman with straight black hair and a light beige top; clean-shaven young man with short hair and a pale crew neck. Bottom row: smiling woman in her thirties with shoulder-length chestnut hair; man with a short dark beard, dark brown beanie and ochre hoodie; woman with long wavy dark hair and a charcoal top; man in his thirties with short light brown hair and a navy sweater. Results should work as 40-pixel square thumbnails. Wide 2:1 contact sheet, no text, no watermarks, no logos.

</details>

## Browser acceptance

Use a fresh Compose workspace with the demo migration. Open `/?date=2026-06-01&view=week` for a fixed Monday-first reference. Compare the empty week, selection bar, assigned template colors, custom assignment, and month grid at the desktop dimensions above.

1. Verify the default Russian labels, eight employees, default templates, and zero coverage. Search for a partial name with case changes and clear the search.
2. Select independently and by a rectangular range. Compare the selected cell highlights and the distinct employee and day counts. Check keyboard focus and selection.
3. Assign templates from a cell, the template controls, and a date header. Clear one cell and confirm the corresponding coverage updates while unrelated days retain their counts.
4. Apply a custom shift across several cells, check overnight duration and invalid equal-time feedback, then move an assigned shift by pointer and by keyboard.
5. Navigate across weeks and switch to month. Confirm the full range is reachable by horizontal scroll, coverage remains aligned and hidden rows remain reachable. Verify pending edits survive date and locale changes.
6. Save, refresh, and verify rehydration. Publish the saved revision. Save a later change and check that the status returns to draft. Use a second client to verify that a stale revision leaves unsaved edits visible.
7. Check English and Russian on desktop and a narrow viewport. Verify persistence of locale, no document-level horizontal overflow, and access to the template panel and actions by keyboard.
8. Measure scrolling, selection, and drag feedback while a full 31-day grid contains test shifts. Record the browser, viewport, display refresh rate, frame intervals, and any dropped frames alongside the release verification.
9. Reload a navigated period and verify the date and calendar mode survive. Compare a direct visit to `/status` with the sidebar route. Check its retry action and verify an unrecognized page URL returns to the schedule.
10. Fill a week and a month from the footer. Verify the result stays in the draft, existing assignments and pending clears are preserved, and repeating the action creates no extra edits. Check the GitHub link, both languages, and the narrow layout.

## Verified release behavior

The Compose build was compared with the reference at 1700 by 1024 CSS pixels. The browser checks covered the empty and populated week, the rectangular selection rail, assigned template and custom colors, and the compact month. At 390 px the calendar scrolled inside its card, templates stacked below it, and the keyboard could both open the shift dialog and reach the custom time inputs.

The browser assigned templates from the date header, cell picker, and sidebar. A native pointer drop assigned a template, moved a shift to an empty cell, and preserved both shifts when the target was full. Keyboard navigation kept focus outside the sticky employee column and coverage footer. It could also move an assignment and reach a late-month anchor. Clearing a shift updated coverage immediately, and equal custom times preserved the existing assignment while showing validation.

In the isolated PostgreSQL workspace, saved shifts, the publication marker, and the selected language survived reload. A subsequent edit returned the schedule to draft when saved. Two browser clients demonstrated that a stale revision preserved unsaved changes and that refreshing applied the latest server changes alongside the retained draft. Locale and period changes preserved pending edits.

## Frame timing

The final production build was measured in foreground desktop Chrome 158 on Windows with an RTX 5090 and a 240 Hz display. The reported viewport was 1360 by 819 CSS pixels at a device-pixel ratio of 1.25. July 2026 contained 246 shifts across 8 employees and 31 dates. The test timed consecutive `requestAnimationFrame` callbacks while scripted inputs moved the scroll position, resized a selection up to all 248 cells, and alternated two valid drag targets. All 90 drag feedback updates highlighted their target. Native pointer and keyboard behavior were checked separately.

| Interaction     | Frames | Mean FPS | 95th percentile | Longest interval | Intervals over 16.8 ms |
| --------------- | -----: | -------: | --------------: | ---------------: | ---------------------: |
| Calendar scroll |     90 |    77.98 |         16.7 ms |            25 ms |                      3 |
| Range selection |     90 |   124.84 |         16.7 ms |          20.8 ms |                      2 |
| Drag feedback   |     90 |   227.39 |          4.3 ms |          16.7 ms |                      0 |

The measured interactions sustained 60 FPS on average in this desktop configuration. The sample records browser callback timing and occasional slower frames. Selection and drag feedback reuse unaffected cell trees within each employee row, and the scroll area contains grid painting.

## Hosted demo follow-up

The isolated Compose check covered the schedule and status pages, including loading and retry, search, both calendar modes, deep-link reload, keyboard and pointer editing, coverage, locale persistence, and the footer at desktop and 390 px widths. Save and Publish passed with PostgreSQL, including failed requests, stale revisions, refresh while retaining draft edits, and saving new changes after publishing.

Sample fill added 248 shifts to an empty month, preserved a saved shift and a pending clear in the week scenario, and rejected a batch beyond the 500-cell limit without changing the draft. The public footer links to the private GitHub repository, which requires repository access.

On Windows in headless Chrome 158 at 1700 by 1024 CSS pixels, all 248 sample shifts were present by the next animation callback, 12.5 ms after triggering the action. Over 90 samples per interaction, animation callbacks averaged 240.06 per second while scrolling, 130.91 while resizing the selection, and 239.94 during drag feedback. Selection had one interval over 17 ms.

## Edge-case verification

The isolated Compose build passed calendar boundary, readiness retry, Unicode search, and layout checks in Chrome 158 and Firefox 150. At widths from 320 to 600 CSS pixels, the month grid kept horizontal scrolling inside the calendar. An anchor change within the same week sent a single schedule request for the initial load.

Chrome also verified the native reload confirmation, pointer access to cell options after keyboard selection, focus recovery, and an exclusive move. A committed Save with a missing response recovered through conflict refresh. A stalled Publish expired after 15.5 seconds in the browser and succeeded on retry. Two full sample months stayed in the draft after a third fill exceeded the batch limit.

The PostgreSQL integration suite verified the default-workspace readiness check and a simultaneous Save and Publish with one winning revision. An empty schema and a schema with only the default schedule table each returned HTTP 503 and GraphQL false.

With fonts and portraits loaded in headless Chrome 158 at 1700 by 1024 CSS pixels, all 248 sample shifts were present by the next animation callback in 13.7 ms. Over 90 samples, callback rates averaged 240.06 per second for scrolling, 106.40 for selection, and 239.94 for drag feedback. The respective 95th-percentile intervals were 4.3, 16.7, and 4.3 ms. Selection had two intervals above 17 ms.
