---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01m9p4xxeay6yevswx59ae6rne/release-gate:offline-outbox-gate-recovery
originating_run: 01m9p4xxeay6yevswx59ae6rne
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Offline outbox recovery gate can see a message row before observing its send

## Description

Observed in the clean release gate on `3d06e22032200a035954d65a2c7ecee70c5b6e0d`. Three focused reruns on the same host passed; the gate occurrence remains unexplained unless noted below.

In `web/tests/app-shell.spec.ts:73` (`@shell the page opens offline with the person's waiting words, and recovers by itself`), the queued message and draft survived the offline load. After reconnection the message row and draft were visible, but the spec observed zero send/steer/follow_up POSTs when one was required. The DOM row need not prove a server write; distinguish optimistic rendering and delivery races from loss, duplication or retry behavior. Verify exactly one server-observed send and outbox removal; do not make a local row alone pass.

Focused: `scripts/test-focused.sh --area browser --spec app-shell.spec.ts --tag "the page opens offline with the person"`.

## Acceptance Criteria

- [x] Recovery produces exactly one native user message and clears the outbox.
