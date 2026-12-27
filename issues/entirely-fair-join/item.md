---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while validating Project View on local main
source_ref: taskfleet:01mav59naahmj7vgw3hvkcrj7q/local-check:adr-0056-project-view-index
originating_run: 01mav59naahmj7vgw3hvkcrj7q
originating_run_kind: spinoff
closed: 2026-12-27
---

# Project View cannot validate an unindexed agent-show decision

## Description

## Description

ADR 0056 (asking the agent to show a place) is present in `docs/decisions/` but is not linked from `docs/decisions/index.md`. The Project View validator rejects the documentation as a result, and readers browsing the index cannot find the decision.

## Steps

Run `python3 scripts/validate-project-view.py` from a checkout of main. The validator reports `adr-0056-agent-shows-a-place.md: ADR is not linked from decisions/index.md`.

## Expected

The existing decision is reachable from the index and passes the Project View link check.
