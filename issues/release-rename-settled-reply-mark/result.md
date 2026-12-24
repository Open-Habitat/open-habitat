# The rename test runs the journal clock again

Already fixed on main by `bde9327ef`. The test still freezes time for the missing-catalog diagnostic, then resumes it before the stale snapshot is released. The native title and the settled `you` mark must still arrive without a reload or manual refresh.

## Proof and limits

The release-driver experiment in the issue separated the two events: the title and settled reply were already present on the server, but the browser's mark did not change until the missing 8 ms of its one-second invalidation timer advanced. Resuming the clock before releasing the held read passed 12/12 on that VM. The same change is present on main; this closure changes no test or product code and is not a new clean-gate run.

## Decisions for later review

Keep fake time only for the diagnostic. A longer assertion timeout would not advance a paused browser clock, and bypassing the mark would stop checking convergence.
