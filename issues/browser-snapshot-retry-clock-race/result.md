# Result

Already repaired on main by `e33b6a02d` ("test: give the snapshot retry clock room to pause").
The snapshot retry fixture installs its clock at a common explicit anchor and pauses at the fixed
target instead of sampling Node's advancing wall time. The draft-preservation, retry-read and
notice-clearing assertions are unchanged.

## Verification

The repair commit is an ancestor of the current branch. Its recorded held-VM run passed 20 of 20
repeats alongside CPU load, with the existing connection and reconnect cases still passing.

## Limits

No new code or test was needed for this already-repaired issue; the original gate receipt was not changed.
