---
created: 2026-12-29
updated: 2027-01-02
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: observed in focused node test on main
source_ref: taskfleet:01mb06c3wf3eargrtev6y65t4p/unrelated:resource-identities-stop-key
originating_run: 01mb06c3wf3eargrtev6y65t4p
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: c015b4697
  summary: 'test: align Pi release fixtures with credentials and process evidence'
---

# Resource identities test expects stop_key omitted while the companion sends null

## Description

## Description

Running `node --test --test-name-pattern="resource identities carry only launch identities" internal/daemon/pi-device-test/process-extension.test.mjs` fails on main. The companion's `resource_identities` response includes `"stop_key": null` for processes without a stop key, while the test expects the property to be absent. This is unrelated to the handoff-waits change; the focused node check cannot pass until either the companion omits an absent `stop_key` or the test expects null.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by c015b4697, which expects the companion stop_key value with and without a launch.
