---
created: 2026-12-01
updated: 2026-12-24
type: bug
reporter: jari
status: testing
priority: normal
provenance: conductor
provenance_detail: Jari's screenshot from a pilot installation, 1.12.2026 (not stored)
lane: unlaned
preparation: pending
---

# Users and access page is cramped and hard to read with many people

## Problem

On a pilot installation with about ten people (1.12.2026, v0.1.9), Settings ›
Users and access looks bad (Jari, from a screenshot of a desktop-width
browser):

- The Person column is very narrow, so GitHub usernames break mid-word over
  two lines, and every detail (Unix name, last seen, administrator since,
  onboarding status, "default repositories offered") stacks vertically in
  it, making rows very tall.
- One person's onboarding detail dumps the full list of repositories they
  have no access to inline, in monospace, broken character by character down
  the narrow column: one row is taller than the screen.
- The Role column and the action buttons take most of the width while the
  person is squeezed; buttons differ by row (Make administrator + Remove for
  people not signed in; Remove administrator role + Remove access + Remove
  person for others), so the right edge is ragged.
- The operator's own row has overlapping, clipped text and no role or
  actions shown.
- "Remove" vs "Remove access" vs "Remove person" is unclear side by side.

## Next

Direction 1 (Rivit) is implemented; see `result.md` › Toteutus. Next: Jari
tries it on the test server and closes the issue, or reports what to change.

## Decisions

### 2026-12-01T06:44:47Z · @jari

(via conductor) Jari 1.12.2026 (round 1): direction 1 Rivit. The single Poista… dialog (Vain pääsy / Henkilö kokonaan, default Vain pääsy) replaces the separate buttons, per the round's recommendation. Next: implementation.

## Comments

### 2026-12-24T03:20:30Z · @audit

6684f7d7f and 83d5598c2 implement compact ServerAccess rows, one removal dialog and refresh-only uncertain state. Try a crowded real list and check the distinction between ending access and removing the person.
