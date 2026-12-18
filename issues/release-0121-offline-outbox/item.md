---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: fixed
priority: high
provenance: release-gate
source_ref: taskfleet:01ma2fx800b1r6xv9ccr59ft7x/release-gate:release-0121-offline-outbox
originating_run: 01ma2fx800b1r6xv9ccr59ft7x
originating_run_kind: spinoff
closed: 2026-12-18
commits:
- hash: 88f159193
  summary: Keep offline messages after a status read fails
---

# Offline outbox refuses messages after a conversation status read fails

## Description

On the v0.1.21 Chromium release gate (`67e44c781`), `web/tests/offline-outbox.spec.ts` showed the connection-loss banner and the agent's active turn. Both attempts to send plain text were refused: the outbox had no entries and the field held only the newer draft. A person can lose the earlier text by replacing the field after expecting Enter to save it.

A failed conversation-status refresh is enough to reproduce the symptom. The composer treats that failure as grounds to refuse the offline action, even though saving to the device does not require live status. Reconnection must still verify conversation status before posting anything.

## Acceptance Criteria

- [x] Both offline submissions leave the draft immediately and appear in the outbox in order, even after an in-flight status read fails.
- [x] No host writes while status is stale; once it is fresh, the ordinary send path delivers each entry exactly once in order.

## Resolution

### 2026-12-18T06:05:12Z · @issuectl

Fixed in v0.1.21: failed status reads no longer block local outbox admission, but sending still requires fresh status. Verified with the deterministic outage case, the repeated browser suite, and the December 17, 2026 full clean gate on the exact tagged tree.
