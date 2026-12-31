---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: testing
priority: normal
lane: unlaned
---

# The desktop header case reads boxes while Archive is being replaced

## Description

`lab-desktop-header.spec.ts` failed a release gate at 1280 px with *Missing header action*, and 3 of 60 runs with six workers (1280 and 1600 px). The product is not at fault.

The case renames the conversation while its first turn settles and then reads four boxes once. *Archive* is disabled until the turn has ended. A disabled `ControlButton` with a tooltip stands inside a focusable help group, so enabling it replaces the element. In all three traces the locator had resolved to the disabled *Archive*, the status, handoff and history reads that end the turn were in flight, and the box read had no element left. The other three elements stayed. `Navigation.tsx` and the test are unchanged since v0.5.0.

The boxes are now read again until all four are there, within 5 seconds; an absent action still fails. 80 of 80 runs passed.
