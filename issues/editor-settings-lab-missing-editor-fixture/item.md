---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:editor-settings-lab-missing-editor-fixture
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Editor settings lab test expects VS Code without an editor fixture

## Description

The LAB browser suite on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` fails all four `web/tests/lab-editor-settings.spec.ts:10` variants (1440 and 390, light and dark). After focusing CodeMirror and tabbing, `getByTestId('segment-vscode')` finds no element. All four accessibility snapshots explicitly say the server has no functional VS Code and show only CodeMirror.

`EditorSettingsControl` now only offers the VS Code option when the managed editor is available. The lab test never supplies the fake editor; the browser host only supplies one under `BROWSER_HOST_EDITOR=1`. Keep the degraded behavior, use the normal fake editor for the two-choice keyboard/persistence test, and ensure the unavailable case is covered. No real code-server is required.
