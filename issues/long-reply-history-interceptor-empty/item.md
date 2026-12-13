---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01m9p4xxeay6yevswx59ae6rne/release-gate:long-reply-history-interceptor-empty
originating_run: 01m9p4xxeay6yevswx59ae6rne
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Long-reply preview gate interceptor tries to parse an empty history response

## Description

Observed in the clean release gate on `3d06e22032200a035954d65a2c7ecee70c5b6e0d`. Three focused reruns on the same host passed; the gate occurrence remains unexplained unless noted below.

In `web/tests/lab-long-reply-preview.spec.ts:12` the native history interceptor failed with `Unexpected end of JSON input` at `response.json()` and aborted the reload. It assumes every matching request has a body. A conditional history read can return a bodiless 304; `2441757ab` fixed the same class in `lab-model-rows.spec.ts`. Record the failing response status in a synthetic reproduction, then make the rewriting route request a body when it needs to inject the truncated opening reply. Preserve the assertions for the saved reply, both tools and the final reply.

Focused: `scripts/test-focused.sh --area browser --spec lab-long-reply-preview.spec.ts --tag "a saved long opening reply survives"`.
