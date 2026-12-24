---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: low
provenance: other
provenance_detail: synthetic browser observation
source_ref: taskfleet:01mak758vvwxvfxg7037n45stw/observed:queued-followup-footer-fall
originating_run: 01mak758vvwxvfxg7037n45stw
originating_run_kind: spinoff
preparation: ready
---

# Earlier messages fall when the queued follow-up leaves the composer

## Description

A following reader's messages can fall when the composer loses its queue card during the handoff to a queued follow-up. If the transcript and the footer change on different frames, the new content does not hide the jump.

## Reproduction

Run `web/tests/next-waiting-row.spec.ts` with `--tag '@settlement-frames queued'`. Reopen a short existing synthetic conversation and hold a direct streamed answer open. Open the same conversation in a second tab and queue a follow-up there. Let the first turn finish while following in the original tab. The fixture lets the queue update arrive before the next native user entry.

## Observed

At 1280 × 900 in Chromium the queue card disappeared and the reading area's bottom, the original prompt and its reply moved down 71 px on the same frame. The transcript kept its height and the 24 px work strip stayed visible. The next turn then lifted the earlier messages as its content entered history, so comparing only the first and last frame misses the fall. No waiting-conversation offer was shown. This is separate from the disappearing strip inside the transcript in @direct-reply-work-strip-fall.

## Expected

Removing the queue card does not push earlier text down while the follow-up moves into the transcript.
