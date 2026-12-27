---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# A long-time user can no longer turn on an experiment

Turning on an experiment in Settings › Experimental features failed with an error every time (maintainer, 27.12.2026, v0.2.0). The daemon answered `503 preferences_unavailable`.

The preferences file keeps at most 32 enabled experiments. A feature that graduates leaves its key in the file, and the person has no switch left to turn it off. The maintainer's file held 32, of which 27 had graduated, so nothing more fitted. Anyone who has tried many experiments over the releases meets the same.

## Next action

None: when the document is full, keys of features no longer in the catalog make room for the new choice. Try it on an installation with a full file.

## Acceptance Criteria

- [x] A full file of graduated features takes a new choice, and current choices stay.
- [x] A test fails if the catalog itself grows past the limit.
