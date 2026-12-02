# Result

The composer stack did not regress; the spec did. No product change.

## Evidence

The check measures queue, background strip (`.ah-bg-strip`), next-waiting
line and field. After the graduation the failing run's page snapshot holds
the queue, the next-waiting line and the field, and no strip at all, so the
check waited 15 s for a box that was never coming.

The strip is drawn only while the conversation has background facts
(`BackgroundStrip`: workers, helpers, processes, or assets such as a wake
chip). Before the graduation the synthetic host's process bridge listened
only with certain experimental switches on; the daemon then truthfully
called the process inventory unavailable, and the strip reports that as a
pill (`present` when availability is `unavailable` and Pi runs). The
graduation made the stand-in bridge always listen
(`test/browser-host/fakepi_bridge.go`), so the inventory is available and
empty and the strip is rightly absent. The strip the spec measured was an
artifact of the test host, not something a person's conversation shows.

## Fix

The case gives its conversation a pending wake through the host's wake
fixture. The wake's chip lives in the strip (the graduated wake-as-chip
presentation), so the strip is there for a reason a person would see, and
the same assertions run: queue above strip above next-waiting line above
field, 9 px gaps, the next line aligned with the queue's x and width.
Measured with the wake: 1440 wide queue 653–715, strip 724–750, line
759–795, field 805; 390 wide queue 631–701, strip 710–742, line 751–791,
field 801; x and width equal (532/732 and 14/362). Screenshots of both
widths: `/var/tmp/agent-keep/v0111-gate-fixes-2/stack-1440.png` and
`stack-390.png` (outside git).

## Decisions for later review

- Kept the strip in the measured stack by adding a wake, instead of
  measuring only queue, line and field. Alternative: drop the strip from the
  check. The strip between queue and line is the arrangement the check
  exists for, and the wake chip is now its ordinary resident.

## Verification

`next-waiting-row.spec.ts` whole file, 5/5, in the focused run with the
other touched specs (23 ordinary cases passed).
