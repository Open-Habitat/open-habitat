# Result

Already repaired on main by `c015b4697` ("test: align Pi release fixtures with credentials and process evidence").
The Claude bridge fixture now asserts that read-only model selection creates no credential store, the
process fixtures stop treating command text alone as live Taskfleet evidence, and the resource identity
expectations match the companion's `stop_key` wire field for rows with and without a verified launch.
The native credential-write and positive live-task coverage is unchanged.

## Verification

The repair commit is an ancestor of the current branch and carries the release-gate issue reference.

## Limits

No new code or fixture was needed for this already-repaired issue.
