---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure and reproduced with a controlled browser test
source_ref: taskfleet:01m9pex2chhmcpqdfb76h5sa5e/gate-failure:archive-snapshot-hold-expiry
originating_run: 01m9pex2chhmcpqdfb76h5sa5e
originating_run_kind: spinoff
closed: 2026-12-13
---

# Archive snapshot test can discard the correct response when its hold expires

## Description

The clean browser gate can fail `web/tests/archive-row-leaves-once.spec.ts` even though both archived rows leave the rail exactly once and the snapshot reports both as archived. The failure is `settled(ids.slice(0, 2), since)` timing out at the first fixture release, after both archive requests returned HTTP 200.

The synthetic hold automatically expires after four seconds. The test only accepts snapshots observed after the timestamp it takes immediately before explicit release. If the fixture has already let the read finish and the page has received that snapshot, the test discards the correct response. The page has no reason to request another snapshot merely because the fixture release was called.

On the gate machine the unmodified spec passed three focused runs. In a separate diagnostic run, the same browser scenario waited for the fixture's timer before taking the release timestamp. It observed a snapshot containing both archives and recorded `[true, false]` for each row, then reproduced the gate's five-second timeout at the unchanged predicate. Neither the app nor the archive requests were changed.

Make the test correlate the snapshot it holds with the release and distinguish an expired synthetic hold from an archive regression. Keep the two writes in the intended read window and preserve the assertion that each archived row disappears once, without reappearing.
