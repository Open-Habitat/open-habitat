---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: low
provenance: other
provenance_detail: synthetic browser observation
source_ref: taskfleet:01mak758vvwxvfxg7037n45stw/observed:error-settlement-extra-work-strip-fall
originating_run: 01mak758vvwxvfxg7037n45stw
originating_run_kind: spinoff
preparation: ready
---

# A failed reply briefly adds a second work strip and drops the sent bubble

## Description

If a streamed answer ends in a provider error, earlier text can jump up and then fall back as the failed turn is saved. The final error message is useful; the movement comes from an intermediate layout, not from making room for the error itself.

## Reproduction

Run `web/tests/next-waiting-row.spec.ts` with `--tag '@settlement-frames error'`. On a synthetic idle conversation that already has an earlier answer, send a prompt that streams one line without tools, then have the provider fail the turn. Watch the sent bubble through native history and run settlement.

## Observed

At 1280 × 900 in Chromium the sent bubble and the reply moved down 49 px between frames. The offer never appeared and the reading area did not resize. The 24 px work strip above the streaming reply was replaced by a 41 px strip **below** the saved error. The transcript then lost 49 px when the extra strip disappeared. The sent bubble finished 32.6 px above where it started; comparing only the first and last frame misses the fall.

The failed native entry does not merge with the live tail in `web/src/app/HistoryView.tsx`. This needs its own handoff check: do not leave a permanent blank where the extra strip flashed. The ordinary direct-reply fix in @direct-reply-work-strip-fall holds the space before the same reply; this is a separate live row during the error handoff.

## Expected

The failure stays visible without a temporary second work row making the sent message fall.
