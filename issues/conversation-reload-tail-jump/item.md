---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01maw563a201zmve918kzgq3d5/conversation-reload-tail-jump
originating_run: 01maw563a201zmve918kzgq3d5
originating_run_kind: spinoff
---

# The last reply jumps as a refreshed conversation finishes opening

## Description

## Description

A recording from a test installation on pilot.1414 shows an existing conversation reopening after a browser refresh. The title, selected list row, editor and history-loading text appear first. The history then paints at the tail with raw Markdown. About a quarter-second after the first history paint, the final reply moves up 148 recording pixels and leaves a gap over the editor. It comes down 197 pixels in two steps as the previous turn's Changes card appears and the gap closes. The sequence takes under a second; the editor stays in place. The final view matches the pre-refresh position.

## Cause

`useOpeningPosition` reveals the tail when the native history is ready. `Markdown` initially paints its plain Suspense fallback while its dynamic import is pending. Replacing that fallback changes history height; the general follow-latest shrink hold retains the taller provisional height. `TurnChangesSource` also fills an older turn's Changes row asynchronously after the history has already painted. The first-message lab measurements begin on Send in a loaded document and do not exercise settled history opening on a cold document with these assets and reads outstanding.

## Acceptance criteria

- With a formatted final reply and a preceding Changes row, refreshing a tail-following conversation paints the settled tail without exposing the raw-to-formatted jump or an intermediate empty gap when dependencies finish promptly.
- The title and editor are not delayed by transcript settling. The transcript still becomes readable with a slow or failed dependency; saved reading places and the offline first send continue to work.
- A synthetic browser test delays the relevant dependencies and inspects the first visible transcript as well as the final state.
