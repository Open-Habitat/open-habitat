---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:tailscaled-no-logs
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
lane: tailscaled-no-logs
---

# Always start Habitat-managed tailscaled with --no-logs-no-support

## Description

The per-person node command in internal/daemon/own_machines_linux.go omits the logging opt-out. Habitat should not send node diagnostic logs by default. This is a fixed launch policy, independent of site rules.

## Acceptance criteria

- [ ] Include --no-logs-no-support exactly once in tailscaledArgs and rendered ExecStart. Keep userspace networking, state, config and socket arguments unchanged. Add no switch.
- [ ] Ensure previously generated managed units pick up the flag on upgrade or reconciliation without losing node state or enabling a stopped node. Leave independent services alone.
- [ ] Assert the literal flag independently of the helper in unit tests, cover an old generated unit and verify the pinned binary accepts the arguments. Document the loss of vendor log-based support.
