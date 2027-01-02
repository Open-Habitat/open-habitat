# Result

Already repaired on main by `9a55fc7b1` ("test(web): await the settled default model update in the lab test").
The lab layout test waits for the completed catalog response carrying the managed update before checking
the notice layout, keeping its viewport, undo, dismiss and accessibility assertions.

## Verification

The repair commit is an ancestor of the current branch and carries the issue reference.

## Limits

No new code or test was needed for this already-repaired issue.
