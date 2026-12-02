---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: high
provenance: other
provenance_detail: v0.1.11 clean gate failure (attempt 2)
source_ref: taskfleet:01m8sxcz1tfw73zvv55873gmy5/gate-finding:next-waiting-row-stack-geometry-after-graduation
originating_run: 01m8sxcz1tfw73zvv55873gmy5
originating_run_kind: spinoff
lane: v0111-gate-fixes-2
lane_seq: 2
preparation: ready
closed: 2026-12-02
---

# Composer stack geometry check fails since the seven-feature graduation

## Description

## Description

`web/tests/next-waiting-row.spec.ts:101` ("acceptance opens, live list empties and reopens, finish closes permanently") fails deterministically since faeb2adb7 ("graduate seven experimental features"): the composer-stack geometry check at lines 152–167 (queue, background-work strip `.ah-bg-strip`, next-waiting line, input; 9 px gaps, next line aligned with the queue's x and width) does not pass within 15 s.

## Observed

v0.1.11 release gate on 7c3686a78 (clean CCX43 VM) and 3/3 focused runs on the held VM. At d54fcc1c5, faeb2adb7's parent, rebuilt on the same VM, the spec passed.

## Not yet known

Whether the composer stack really changed in a way a person sees (wakes moved into the field as a chip, so the stack's order or alignment may differ) — a product defect — or the spec's geometry predates the accepted wake-as-chip design. The fix worker decides from a screenshot of the composer stack at 1440 and 390. Blocks the v0.1.11 cut either way (it fails every time).
