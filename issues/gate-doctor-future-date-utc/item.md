---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 gate attempt 2 evidence, read while extending release-cut
source_ref: taskfleet:01m8tgm0ned5v07fwjwz1ayc8s/gate-flake:doctor-future-date
originating_run: 01m8tgm0ned5v07fwjwz1ayc8s
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Clean gate final-checks fails near UTC midnight: issuectl doctor calls local next-day issue dates future

## Description

The clean gate's `final-checks` phase runs `issuectl doctor --json`, which
reports an issue whose `created`, `updated` or `closed` date is after the
current day as `timestamp_issues` ("updated date 2026-12-02 is in the
future") and exits non-zero. Issue dates are written in the author's local
time (Europe/Helsinki here); the release gate runs on a VM whose clock is
UTC. A gate that reaches `final-checks` between local midnight and UTC
midnight therefore fails it whenever an issue was touched after local
midnight.

Observed on the second v0.1.11 gate attempt: `final-checks` ended at
23:23 UTC on 1.12.2026 in 0 s with exit 1, the doctor report listing 15
such dates on issues updated or closed on 2.12. local time, and nothing
else wrong in that phase. That run also had browser and Go failures, so the
gate was red anyway, but:

- a gate with nothing else wrong would have failed on this alone, and
- the release cut's known-test-defects route requires every phase outside
  the diagnosed test failures to have passed, so a failed `final-checks`
  refuses a release whose only real failures were diagnosed test defects.

The window is 00:00–02:00 local time in winter and 00:00–03:00 in summer.

## Possible directions

- Run the gate's doctor with the timezone the issue dates are written in
  (`TZ=Europe/Helsinki issuectl doctor --json`, if doctor compares against
  the local date), or
- let a date one day ahead pass (an issuectl change: compare against the
  latest date anywhere on Earth, UTC+14), or
- have the gate ignore `timestamp_issues` while still failing on every
  other doctor finding.

## Acceptance

A clean gate started so that `final-checks` runs at 23:30 UTC, with an issue
dated the next calendar day, passes `final-checks`.
