---
created: 2026-12-14
updated: 2026-12-14
type: feature
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01m9swe2aazn038t6t9p7947xf/implementation:acknowledge-failed-schedule-run
originating_run: 01m9swe2aazn038t6t9p7947xf
originating_run_kind: spinoff
closed: 2026-12-14
---

# Acknowledge a failed schedule run from its timeline

## Description

Opening schedule details must not dismiss a failed-run notice. The chosen design is Aikajana, direction 2 of design-system/prototypes/rounds/2026-12-14-ajon-kuittaus-3/.

## Acceptance Criteria
- [x] Acknowledgment affects only the cited failed run, persists across reload, and leaves history and other blockers intact.
- [x] Rail, list and details agree; a newer failed run still asks for attention.
- [x] Schedule details show the actual known reason and chronological times, or explicitly leave unknowns unknown, on desktop and phone in Finnish and English.

## Tests Run

- [x] Focused daemon tests and race checks: exact and repeated commands, foreign peer denial and separate account state, readback, concurrent newer failure, unchanged schedule and run outcomes, and bounded native evidence.
- [x] Contract fixtures, generated fingerprints and the actual gateway responses in the browser: legacy list shape without the opt-in and the new list consumed by the strict reader.
- [x] Synthetic Chromium schedule journeys, including Finnish desktop and English phone timelines in both orders, an unknown cause, the Explain-mode guard, reload, and the original failed run in history. Compared the product captures with the selected round at both widths.

## Implementation Notes

The provider reset is shown only when the failed turn records an absolute reset. A clock without a date, an estimated retry delay, a warning, and later account settings are not substitutes. Older records with no specific cause remain unknown. Existing clients can keep reading the unextended v1 reply; older records remain readable after upgrading. A pre-feature daemon does not understand the new persisted run fields, so a binary-only downgrade after those fields have been written is not supported.

## Resolution

### 2026-12-14T09:37:51Z · @issuectl

Implemented the chosen Aikajana layout. The synthetic scheduled-runs browser suite passed all seven tests; the three acknowledgment journeys passed again after rebasing. Focused daemon and race checks verified per-run persistence and stale-write safety. Contract checks verified that unextended v1 clients keep their response shape.
