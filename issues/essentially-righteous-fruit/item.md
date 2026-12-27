---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/ordinary-tooltip-accessibility
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Ordinary tooltips do not carry the existing accessibility linkage

## Description

At phone width, open the editor with nothing to save and hover its disabled Save control. The wrapper refers to a generated tooltip ID but the visible tooltip has no matching ID; a screen reader cannot use that association. In the conversation header the ordinary explanation portal also trips the landmarks audit while its tooltip is shown. Reproduced independently on main at 806e9d9db in both 390px `workspace-editor.spec.ts` local-header cases and in `lab-icon-tooltips.spec.ts`. Preserve the control-to-help association and verify the actual tooltip portal with the accessibility audit.
