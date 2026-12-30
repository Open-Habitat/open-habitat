---
created: 2026-12-29
updated: 2026-12-30
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: Synthetic browser failure and controlled web hook reproduction
source_ref: taskfleet:01mb0wth0smt6xgbqz6npfbm50/observed:delivered-steer-stays-in-queue-card
originating_run: 01mb0wth0smt6xgbqz6npfbm50
originating_run_kind: spinoff
---

# A delivered steer can stay in the composer queue after a late acknowledgment

## Description

A steer that reaches the host just after a turn ends can start a new turn and appear in native history exactly once while its composer queue card still says it is waiting. The native queue is empty. Unlike `steer-stuck-after-turn-end`, this message has already arrived; acting on the stale card would be misleading.

The synthetic browser case `browser-conversation.spec.ts` ("a steer that arrives after the turn ended is sent, not refused") captured history arriving before the acknowledged status. A controlled `useSentMessages` hook reproduction fails on both `79a018f3e` and `f8c74bff4`: enqueue a local steer, observe an empty native queue and the new native user entry while the acknowledgment is pending, then change only `sendObservation` to accepted. The local queue still has one item.

Since `70bb641c7`, the acknowledgment effect marks the local item accepted but does not reconcile it against the history already held. The reconciliation effect depends on new history or native queue observations, not the arrival of that acknowledgment. Prove both orders remove the card without another read or timer and without collapsing equal messages that are genuinely queued.
