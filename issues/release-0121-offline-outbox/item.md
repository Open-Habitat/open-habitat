---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: high
provenance: release-gate
source_ref: taskfleet:01ma2fx800b1r6xv9ccr59ft7x/release-gate:release-0121-offline-outbox
originating_run: 01ma2fx800b1r6xv9ccr59ft7x
originating_run_kind: spinoff
---

# Offline outbox refuses messages after a conversation status read fails

## Description

On the v0.1.21 Chromium release gate (`67e44c781`), `web/tests/offline-outbox.spec.ts` showed the connection-loss banner and the agent's active turn. Both attempts to send plain text were refused: the outbox had no entries and the field held only the newer draft. A person can lose the earlier text by replacing the field after expecting Enter to save it.

A failed conversation-status refresh is enough to reproduce the symptom. The composer treats that failure as grounds to refuse the offline action, even though saving to the device does not require live status. Reconnection must still verify conversation status before posting anything.

## Acceptance Criteria

- [x] Both offline submissions leave the draft immediately and appear in the outbox in order, even after an in-flight status read fails.
- [x] No host writes while status is stale; once it is fresh, the ordinary send path delivers each entry exactly once in order.
