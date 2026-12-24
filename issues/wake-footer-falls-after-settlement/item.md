---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: low
provenance: other
provenance_detail: synthetic browser observation
source_ref: taskfleet:01mak758vvwxvfxg7037n45stw/observed:wake-footer-falls-after-settlement
originating_run: 01mak758vvwxvfxg7037n45stw
originating_run_kind: spinoff
preparation: ready
---

# A scheduled wake drops the transcript when its footer closes

## Description

When a conversation finishes work it started on its own scheduled wake, the footer can shrink and drop the transcript toward the composer, even when no other conversation is on offer.

## Reproduction

Run `web/tests/next-waiting-row.spec.ts` with `--tag '@settlement-frames wake'`. Reopen a short existing synthetic conversation, give it a due wake and follow its new streamed answer. Let the wake's turn settle and watch a message that was already on the page.

## Observed

At 1280 × 900 in Chromium the wake chip disappeared, the transcript viewport's bottom moved down 35 px, and the earlier bubble and latest reply moved down exactly 35 px on that same frame. The 24 px work strip was still visible, the transcript kept the same height, and no waiting-conversation offer was present. The wake's footer lifecycle needs attention separately from @direct-reply-work-strip-fall.

## Expected

The wake's footer should be able to go away without making the visible text fall.
