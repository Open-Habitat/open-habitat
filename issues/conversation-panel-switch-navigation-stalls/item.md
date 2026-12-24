---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:conversation-panel-switch-navigation-stalls
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Conversation navigation can stay on the old thread after clicking another

## Description

The ordinary Chromium gate on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` failed `web/tests/agent-views.spec.ts:91` (“each conversation restores its own panel”, 1366 px). After conversation B shows its seeded file card, clicking A's navigation link returns, but the browser URL still shows B after 5 s. This happens at the first navigation, before any panel-restoration assertions.

Check whether the link intent is lost, the route is overwritten by a stale session selection, or the click was actually a stale fixture target. Preserve conversation and panel state, and distinguish a current route race from a test timing problem before adjusting timeouts.
