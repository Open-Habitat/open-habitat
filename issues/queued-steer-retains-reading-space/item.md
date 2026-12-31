---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: testing
priority: normal
provenance: test
source_ref: taskfleet:01mb589j3ze9ekp0chc915hgza/gate:composer-queue-insertion-retained-gap
originating_run: 01mb589j3ze9ekp0chc915hgza
originating_run_kind: spinoff
---

# Queuing a steering message can leave extra space above the queue

## Description

## Description

In a reopened conversation at desktop width, send a steering message while the agent is working. The message queues, but the transcript can retain an extra spacer above the queue. The usual 9 px between the working strip and the queue becomes 15.1875 px for at least five seconds. The queued text and controls remain available. This is on queue **insertion**, before adding an attachment, restoring a draft or settling a follow-up.

## Reproduction and evidence

The amd64 clean gate for commit `957f6e5cc9c937e3822392843a7d593f87ae1f48` failed only `web/tests/lab-composer-stack-gaps.spec.ts:62`, `composer stack gaps and edges at 1440`, at the `queued` measurement. The test reopens an existing conversation, holds the active turn, and sends a steering message. On the same held VM, the unmodified case reproduced the same gap and timeout twice in 12 runs (no injected reply delay). Both failing traces show `--ah-reading-space: 6.1875px` on `.ah-conversation-stream` as the queue becomes visible. The 9 px spacing token itself did not change.

A diagnostic-only capture on the same built product, under 2× Chromium throttling and 60 ms reply jitter, reproduced it four times in eight cases. In all four, the retained spacer was present as the queue became visible and still present at timeout; the stream was not scrollable. In the four passing cases, the queue began at the same coordinate, the working strip reached 6.1875 px closer, and there was no retained spacer. The measured gap is real; no user input or test assertion was removed.

## Expected

In a conversation following the end, enqueueing an explicit steering message leaves the normal spacing between the active work and queue. Preserve reading position on independent automatic layout changes and leave the existing attachment and restore coverage intact. Verify the repro at 1440 px, and the other widths, with and without injected jitter. The separate attachment and queue-restore bugs are described in @composer-footer-gap-and-settlement.

## Comments

### 2026-12-31T09:41:06Z · @release-driver

The local waiting row is replaced by the queue after the Send event's one-frame input marker has expired. On the failed trace the available stream shrank 71px at that handoff, while the waiting row and intervening receipt disappeared from the transcript (77.1875px of occupied height). The ordinary reading guard interpreted the 6.1875px difference as lost reading space and kept it after the layout settled.

`26573a924533032cdd56097a777bd48c5b420bd0` carries the local waiting-row identity through the real queue callback and removes only that row's measured footprint, including its margins, from the preservation budget. The focused control still keeps 29px when an independent footer closes at the same time; without the real pending-event identity it keeps 0px, and ignoring the row margin keeps only 24px.

The exact combined candidate `ec76623aa8fa1b639899059ce5a833f288d9c8da` passed 40 repeats each at 1440 and 390 CSS pixels under 2× Chromium throttle and 60ms reply jitter, as well as the reading-position unit checks and the targeted conversation and first-message browser suites. The unrelated past 390px opened-empty footer growth was not changed. Waiting for the clean release gate and live use.
