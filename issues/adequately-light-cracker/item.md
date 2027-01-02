---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: integration check reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/project-view-removed-pi-model-list
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: e71692bf9
  summary: 'docs(issues): drop the link to the removed model list'
---

# Project View fails on a link to the removed Pi model list

## Description

On local main at 806e9d9db, run `python3 scripts/validate-project-view.py`. The check fails on the model-catalog row in `issues/service-unavailable-uniform/row-cases.md`: its source link points to `web/src/app/PiModelList.tsx`, removed in b02a5a6b7. The companion row data also names that source. This blocks an otherwise clean Project View check. Point the row data at the current model-catalog status source and regenerate the view, or remove the obsolete citation if it no longer describes a live row.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by e71692bf9, which dropped the link to the removed model list.
