---
created: 2026-12-20
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01maa23tqyfr31rrj8d94gpq6g/observed:large-send-held-child-exit-test
originating_run: 01maa23tqyfr31rrj8d94gpq6g
originating_run_kind: spinoff
closed: 2026-12-21
---

# Large-send browser proof retries before the old Pi child has exited

## Description

The image-send regression expects its second send to use the stopped-child held path, but it retries after the undelivered receipt without waiting for the old Pi process to stop. If stdin is closed and the child has not exited, the daemon deliberately refuses the write and the draft stays intact. The clean gate captured that notice; a fixture-only delay between EOF and exit on its VM reproduced a 409 control_uncertain on the next send. Wait for the stopped state before using the held path. Do not mask a real refusal or change the daemon’s send policy.
