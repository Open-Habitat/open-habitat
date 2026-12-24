---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:protected-microsoft-paused-test-action
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Protected Microsoft browser test expects the hidden action while the site rule is Off

## Description

The ordinary Chromium clean gate on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` fails `web/tests/microsoft-protected.spec.ts:79` (“site ceiling pauses a protected login without removing it”). The paused account and site-limit message appear, but `getByTestId('microsoft-protected-agent')` finds no element at line 103.

That test still requires a disabled control. The current supported UI deliberately hides that action when `siteOff` (`web/src/components/MicrosoftProtected.tsx`) and still permits disconnection. Assert absence while Off, retained paused account and remove affordance, and restoration when Read is selected. Do not change product behavior just to satisfy the old expectation. Confirm with the focused test.
