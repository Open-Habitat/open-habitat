---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Reproduced from the v0.4.0 release gate on its held VM and on the v0.3.0 tag
source_ref: taskfleet:01maz0h1jjxy85wgt2qrw3d357/gate2:queued-send-stop-tab-close
originating_run: 01maz0h1jjxy85wgt2qrw3d357
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 7a3f9099c
  summary: 'test(web): hold steer reply in the synthetic host for Stop at close'
---

# Hold the queued-send test response without intercepting Stop

## Description

The v0.4.0 release gate on `15a8e6cf` failed `web/tests/queued-send.spec.ts:1436`: after Stop and immediate tab close, the state remained `accepted` instead of `idle`. The exact test passed 10 normal-speed focused repeats, then produced the same failure twice in 12 runs with Chromium throttled. The identical spec also failed at the same assertion against a build from tag v0.3.0.

The fixture's `route.fetch()` makes a request of its own while the browser's keepalive request is paused. In instrumented failing repeats the application called `fetch` for Stop with `keepalive` during `pagehide`, but the gateway received either one or two steer requests and **zero** Stop requests. The daemon still had exactly one queued copy and no native user message. A response-stage CDP hold removed the duplicate but still intermittently lost the Stop during browser target teardown. Do not treat replacing `route.fetch()` with a CDP response mock alone as sufficient for this test.

With browser network interception removed, both releases stopped and preserved exactly one returned copy in immediate and delayed closes, including under Chromium throttling. Real headed Chromium's Ctrl+W one second after Stop worked on both releases, at normal speed and under throttling. Keep Stop's ordinary browser transport intact and delay only the steer response in the synthetic server, after the real gateway/daemon admitted the message. Keep the tests for zero automatic delivery and exactly one native history entry after explicit resend.

## Resolution

### 2027-01-02T00:06:18Z · @issuectl

Already fixed on main by 7a3f9099c, which holds the steer response in the synthetic host and keeps Stop's transport.
