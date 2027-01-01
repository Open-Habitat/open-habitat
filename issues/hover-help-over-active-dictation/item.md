---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/dictation-hover-help
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Attachment hover help appears over the active dictation controls

## Description

Start dictation and hover the file or assist control beside its text. Hover help should stay away while the person follows the transcription; an ordinary tooltip for the file control appears instead. Reproduced on main at 806e9d9db in `dictation-bar.spec.ts`, case `the row’s aids show no hover help over the text and keep their names, also as icons`. Preserve accessible names while keeping the hover/focus cue out of active dictation.
