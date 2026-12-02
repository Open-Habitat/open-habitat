---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed focused browser failure reproduced on the unchanged base commit
source_ref: taskfleet:01m8sq9p43f1h9grahwmnv2sb7/observed:dictation-phone-geometry
originating_run: 01m8sq9p43f1h9grahwmnv2sb7
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 5
preparation: ready
closed: 2026-12-02
---

# Phone dictation-row geometry check intermittently reports overlapping controls

## Description

# Phone dictation-row geometry check intermittently reports overlapping controls

## Observed

The existing `web/tests/dictation-bar.spec.ts` phone case fails at line 252,
`apart(working.chip, working.stop)`, after a synthetic slow agent turn starts.
The failure occurs on the unchanged base commit
`d6ad02fc8cbdd306b93f46fe567457924446d4b8`, independently of the type-scale work.
At 360 px it reported the chip's right edge as 259 and the stop button's left
edge as 223; the 390 px case passed in that same run. A preceding typography
run reported the same 36 px discrepancy at 390 px, while 360 px passed.

This makes focused browser verification fail intermittently. Whether it is a
transient UI overlap or bounding boxes sampled across a layout transition is
not yet established; the later trace frame alone does not prove which.

## Reproduce

With dependencies installed and `umask 077`, run
`OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec dictation-bar.spec.ts`.
The observed runs used the focused runner's default request jitter. Repeat the
360/390 px cases and retain the trace when the geometry assertion fails.

## Done when

- Establish whether the controls actually overlap in a rendered frame or the
  test combines boxes from different states.
- Fix that cause without weakening the non-overlap requirement.
- Repeat both phone widths with focused reply jitter and confirm the settled
  controls remain touch-sized and separate.

Synthetic evidence: `/var/tmp/agent-keep/design-instructions-quality/type-scale/baseline.log`
and `browser.log`. No live installation was used.
