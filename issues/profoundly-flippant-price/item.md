---
created: 2026-12-01
updated: 2026-12-09
type: bug
reporter: Jari Mustonen
status: testing
priority: normal
provenance: other
provenance_detail: Conductor relay of reporter feedback on December 1, 2026
source_ref: taskfleet:01m8r214rxrncseefdsmy7695p/report:rename-ring
originating_run: 01m8r214rxrncseefdsmy7695p
originating_run_kind: spinoff
lane: unlaned
---

# Conversation stays in an untitled placeholder row after native naming

## Description

An operator reports that repeatedly renaming a live idle Pi conversation does not stick in the browser, although the native session contains the requested name and the CLI list returns it. The rail also shows a grey dashed unknown ring. Investigate title source precedence and session-info event handling; reproduce with synthetic names, fix, and cover rename persistence through subsequent events and reload.
