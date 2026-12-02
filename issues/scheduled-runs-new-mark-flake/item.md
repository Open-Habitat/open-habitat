---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: whole browser suite run after the v0.1.11 attempt-2 gate fixes
source_ref: taskfleet:01m8szqdgh8q6f5tt24wtaw501/suite-flake:scheduled-runs-new-mark
originating_run: 01m8szqdgh8q6f5tt24wtaw501
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 14
preparation: ready
closed: 2026-12-02
---

# Opening a new schedule sometimes leaves its new mark: scheduled-runs spec flakes in the whole suite

## Description

`web/tests/scheduled-runs.spec.ts:79` ("the place counts a new schedule, and the person pauses, resumes, runs now and deletes it") failed once in a whole ordinary browser suite run (8 workers, 854 cases, the only failure) and passed in three focused runs right after.

## Observed

At line 103, after the schedule's detail opened and showed its cadence and prompt, `getByTestId("schedule-new")` stayed at 2 elements for the whole 15 s (34 polls) where 0 is expected: opening the schedule did not clear its "new" mark, in the list or in the rail. The mark did not merely clear late; it never cleared in that run.

## Not yet known

Whether the page's "seen" write was not sent, was lost, or its result was not read back under load: a product race in marking a schedule seen when its detail opens on arrival, or a spec that reaches the detail before the page is ready to mark it. The case is unrelated to conversation timelines and was untouched by the run that observed it.

## Acceptance Criteria

- [x] A refresh after any schedule action never joins a read begun before that action.
- [x] A web unit test holds the earlier read open across the write and fails on the old store.
- [x] `scheduled-runs.spec.ts` passes under repeats with CPU load.
