---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: low
provenance: other
provenance_detail: synthetic browser observation
source_ref: taskfleet:01mak53md9j5vsgckrqga3kzsf/observed:direct-reply-work-strip-fall
originating_run: 01mak53md9j5vsgckrqga3kzsf
originating_run_kind: spinoff
preparation: ready
---

# A direct answer drops the sent bubble when its work strip disappears

## Description

A direct, streamed answer with no tool calls or displayed thinking can still make the person's sent message drop when the answer finishes, even when no other conversation is waiting. The movement is in the transcript, not the composer.

## Steps

1. Open a conversation with some earlier messages and follow its latest messages. Leave no other conversation waiting.
2. Send a message that produces one line of streamed text without work to summarize.
3. Watch the sent bubble as the streamed reply becomes a saved reply. The `direct-bubble-without-offer` trace in `web/tests/next-waiting-row.spec.ts` exercises this with a synthetic browser host.

## Expected

Finishing the answer does not move the sent bubble down.

## Observed

The bubble drops 16 px on both 1440 × 900 and 390 × 844 Chromium. The offer is absent in every sampled frame and the transcript viewport keeps exactly the same height. A turn with work to summarize does not show the same movement in the companion traces.

`web/src/components/AgentTurn.tsx` renders a work strip above the text while the turn is live. Once the turn settles, it renders a summary there only if the stage has work. The direct answer therefore loses a row inside the transcript without any change to the footer. This is separate from the disappearing offer above the composer in @quick-answer-moves-bubble: no offer or viewport resize is needed to reproduce it.
