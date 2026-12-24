---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: visual review of the Chinese interface
source_ref: taskfleet:01majzxr2qtcy3jehh8xcybf4v/observation:schedule-model-refusal-width
originating_run: 01majzxr2qtcy3jehh8xcybf4v
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
---

# A schedule's model refusal is one character wide

## Description

On the page of a schedule whose model accepts interactive conversations only,
the refusal row is one character wide: every letter of the message stands on
its own line, in every interface language, so the page is thousands of pixels
long and the message cannot be read.

Steps: choose a default model that is chat only, let a schedule that uses the
default pause for it, and open the schedule at a desktop width (1440 px). The
browser test `scheduled-runs.spec.ts`, "a chat-only default pauses a run and a
schedule", reaches the state; it asserts the text, not its width.

Cause: `.sc-model-setting` in `web/src/components/Schedules.css` is a grid with
`justify-items: start`, and `.ah-service-failure` inside it is an inline-size
container. Size containment makes its content count as nothing for the width it
would shrink to, so it gets none. The row needs the full width of the grid
(`justify-self: stretch`, or `width: 100%` on the row).
