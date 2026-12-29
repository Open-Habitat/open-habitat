---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed in the synthetic browser release gate
source_ref: taskfleet:01mb0xkxw4zg3efrk9wkk371sb/browser-release-gate
originating_run: 01mb0xkxw4zg3efrk9wkk371sb
originating_run_kind: spinoff
---

# Release browser checks expose misrouted side questions and duplicate waiting bubbles

## Description

A side question can be sent as a main steer if conversation status becomes stale between selecting Side Ask and pressing Send. The native prompt can also appear alongside one of its original waiting bubbles when Pi accepts a joined batch before the next status read. Both occurred in the release browser suite with synthetic data.
