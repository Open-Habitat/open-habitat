---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 clean gate failure
source_ref: taskfleet:01m8sq9jf84hsdf3n3xbtht778/gate-finding:iprally-settings-index-when
originating_run: 01m8sq9jf84hsdf3n3xbtht778
originating_run_kind: spinoff
lane: v0111-gate-fixes
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Settings search offers IPRally when its experimental switch is off

## Description

Settings search offers IPRally while the experimental IPRally switch is off, and the result points to a row that is not on the page.

## Observed

v0.1.11 release gate on commit e1593f85e (clean VM, idle): `web/tests/settings-search.spec.ts:39` ("every index row is on its section's page and every page row is in the index") fails deterministically, 3 of 3 focused runs:

```
Locator: locator('.s-main [data-settings-row="iprally"]')
Expected: attached
Error: element(s) not found
  at web/tests/settings-search.spec.ts:69
```

## Cause

`web/src/app/settingsIndex.ts` (Integrations section, row `id: "iprally"`, around line 433) has no `when:` condition, but `IntegrationsSettings.tsx` hides the IPRally provider until the person turns on the experimental switch `iprally-connect` (`hidden = id === "iprally" && !iprallyEnabled`). The test treats every index row without `when` as always drawn, which is the index's contract. Searching Settings for "patent" or "IPRally" with the experiment off therefore finds a row that leads to a page without it. The test is right; the index is wrong.

## Fix

Give the index row a `when` (e.g. "the experimental IPRally switch is on") or make the search honour the experimental switch, as other conditional rows do. Check the second IPRally index row (`settingsIndex.ts` ~879, Experimental features) still appears. Rerun `settings-search.spec.ts`.

This blocks v0.1.11 (product defect found by the gate).
