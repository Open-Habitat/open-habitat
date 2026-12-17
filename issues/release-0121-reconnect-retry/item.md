---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: release-gate
source_ref: taskfleet:01ma2fxatq6c6jrdqk2nm4ttx9/release-gate:resilience-reconnect-retry
originating_run: 01ma2fxatq6c6jrdqk2nm4ttx9
originating_run_kind: spinoff
---

# Release gate races the automatic reconnect that dismisses Retry

## Description

The v0.1.21 clean Chromium gate failed `@resilience failed reads recover in place without claiming an empty catalog`. The test removed the synthetic outage and tried to click Retry. The call log shows the control initially present, then disabled while the stream was connecting, and finally detached. The failure snapshot showed the original workspace and no connection notice.

The journal retries automatically after backoff. Once interception has been removed, an automatic EventSource attempt can succeed before Playwright has dispatched the click. The outage notice then ends and Retry disappears. Force that ordering by restoring reads, waiting for a successful EventSource response and for the notice to disappear, then running the old click: it times out even though recovery has already succeeded.

Assert automatic recovery without a click. A manual Retry assertion should only race its own response, not an already-restored connection. Keep checking that the catalog and document survive the outage, and that recovery actually reopens the stream.
