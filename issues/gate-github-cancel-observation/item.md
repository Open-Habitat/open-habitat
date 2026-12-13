---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure in a synthetic browser case
source_ref: taskfleet:01m9qgr3gyxrxbp245bfdw69mn/gate-failure:github-device-cancel-response-body
originating_run: 01m9qgr3gyxrxbp245bfdw69mn
originating_run_kind: spinoff
closed: 2026-12-13
---

# GitHub device-cancel test can lose the response body after the click

## Description

The clean browser gate sometimes fails the synthetic case `@local-github cancelling the device dialog cancels the owned native attempt` in `web/tests/local-sign-in.spec.ts`. The browser sees the DELETE response, but reading its body after the click can fail with Chromium's `Network.getResponseBody: No data found for resource with given identifier`. Playwright's navigation hint does not establish that the product navigated. This was the only failed gate case; the test stopped before it could check that the dialog closed and GitHub remained disconnected.

The check should observe the cancellation without depending on Chromium retaining the DELETE response body after the click, and still fail if the wrong native attempt is cancelled, the dialog remains open, or GitHub becomes connected. Check whether the loss is in test observation or affects the real cancellation before changing the test. The prior `gate-iprally-attempt-observation` result documents the same Chromium observation failure at a different endpoint.
