---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:rules-page-editor-internal-id
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# The Rules page names the last editor by an internal id

## Description

## Steps

Save a rule as an administrator who signs in locally.

## Observed

The row's attribution shows the identity's internal id, so with two administrators nobody can tell who changed the rule.

## Done when

- The row shows the person's name. The id appears only when it is needed to tell two people apart, or when the name is no longer known.
