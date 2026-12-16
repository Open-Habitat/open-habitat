---
created: 2026-12-15
updated: 2026-12-16
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01m9x88e3gfdztrd2vhjt605b6/gate:panel-editor-visibility
originating_run: 01m9x88e3gfdztrd2vhjt605b6
originating_run_kind: spinoff
closed: 2026-12-16
---

# Resolve panel and editor visibility failures in the 0.1.20 release gate

## Description

The v0.1.20 release gate for `2884bf4162e226979744b09c29e3d4d1549243de` fails five browser cases. Each expected element exists but is hidden after navigation, compacting context, a workspace refresh, or reopening an editor. The failures affect conversation-scoped panel behavior added in this release, or assumptions that may have changed with it. Distinguish product regressions from test assumptions before editing. A required editor warning must remain visible with its dirty buffer intact; opening/restoring a panel, changing conversations, and Back/Forward must use intentional mobile behavior.

Ordinary Chromium: `agent-views.spec.ts:91` at 390px (navigation link hidden after opening navigation), `browser-editor.spec.ts:752` (editor workspace warning hidden after refresh), `browser-editor.spec.ts:1018` at 390px (composer hidden after Forward), `conversation-context-view.spec.ts:36` (context view exists but hidden after reloading at phone width). Lab: `lab-editor-syntax.spec.ts:10` (after returning to the same conversation, the editor toggle exists but is hidden, interrupting the repeated measurement). Go/contracts and packaging passed; this was a clean checkout and the failure receipt identified all five browser failures.
