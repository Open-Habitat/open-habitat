---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@graduate-new-shell']
---

# The account bar at the bottom spans the places strip and the sidebar

## Description

On the desktop the person's name stands in a bar at the bottom of the sidebar, with a line above it. Both begin at the sidebar's left edge, so beside them the narrow places strip continues empty to the bottom of the window. The left corner looks cut off (maintainer, 27.12.2026, dark theme, on the test server).

## Next action

Let the bar and the line above it reach across both columns, from the window's left edge to the sidebar's right edge. The places strip ends at the line and scrolls above it when the window is low.

## Acceptance Criteria

- [x] The line and the account bar begin at the window's left edge and end where the sidebar ends, in both themes and at every desktop width that shows the strip.
- [x] With the sidebar folded, the account control stays reachable and the strip does not look cut.
- [x] The account menu opens where it can be read whole; keyboard order and the bar's explanation are unchanged.
- [x] In a low window no place is hidden behind the bar.
- [x] The phone is unchanged.
