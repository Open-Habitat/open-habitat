# Result

Already repaired on main by `be379d4bb` ("test(web): control the refresh tail opening budget").
The browser case now holds the renderer and snapshot reads across a sampled opening frame, runs backend
reads without spending the browser budget, and steps the early reveal and stalled-renderer fallback
separately. No timeout was lengthened and the assertions remain.

## Verification

The repair commit is an ancestor of the current branch and carries the issue reference.

## Limits

No new code or test was needed for this already-repaired issue.
