---
created: 2026-12-27
updated: 2026-12-28
type: bug
reporter: agent
status: testing
priority: low
---

# The sharing menu stays on an output when sharing is off

## Description

On a server whose settings allow neither sharing within the server nor public links, an output that was shared earlier and has been made private again still offers the *Who sees this?* menu on its newest version. Choosing people and the public link are rightly blocked, but the text says that you are sharing the output, although sharing is not in use. Seen twice in two on the release candidate, in Finnish and English, also in a new browser session. An older, replaced version has no menu. Nothing is disclosed.

## Next action

Decide the menu from what the person can do now: with no way to share and no live share, it is not shown. A live share must stay possible to end.

## Acceptance Criteria

- [x] With every kind of sharing off, an output that is private has no sharing menu, whatever its history.
- [x] A share that is still live can be ended while sharing is off.
