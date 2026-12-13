---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-FB615B-scroll
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Scrolling down a tall reply snaps back to its start

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026): in a conversation whose last reply is a single very tall message, scrolling down with the wheel moves the view a little and then snaps it back to the start of that reply, again and again (a sawtooth), so the person cannot read the end of the reply. The mechanism is not proven; likely suspects are a stale reading anchor restored by a ResizeObserver or layout effect (`useReadingPosition.ts`, the conversation's `onScroll`), or the second restorer `useKeepReadingPlace`. Reproduce first (a synthetic tall reply, wheel scrolling in a browser spec), then fix: a person's own scrolling must never be overridden by a position restore.

## Acceptance Criteria

- [x] A wheel step through a tall reply is not undone by a code block resizing.
- [x] Reload restores the reading place, and the conversation still follows at the end.
