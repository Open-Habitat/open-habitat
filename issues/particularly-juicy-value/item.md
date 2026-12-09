---
created: 2026-12-08
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed during synthetic browser regression testing
source_ref: taskfleet:01m9bhsaazbhb4p4tryact3pm8/native-frame-viewer-missing
originating_run: 01m9bhsaazbhb4p4tryact3pm8
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-09
---

# Native browser frame spec cannot open the viewer after starting Chrome

## Description

On main at 7dd2e68f6, with the synthetic Pi fixture and browser dependencies installed, run `BROWSER_HOST_REAL_BROWSER=1 OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser --spec server-browser-frame-native.spec.ts` under `umask 077`. The Ctrl case reaches the browser rail click, then waits 60 seconds for `browser-viewer` to become connected; the element never appears (web/tests/server-browser-frame-native.spec.ts:55). The same failure occurred in both Ctrl and Cmd cases on the feature branch. This prevents the native test from verifying keyboard forwarding or closing the last tab. The cause was not investigated.
