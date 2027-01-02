# Result

Already repaired on main by `96f82e8ce` ("test(web): isolate the two archive pagination triggers").
Playwright scrolls once for the viewport observer and then activates the relocated button by keyboard,
proving each pagination signal separately while checking ordered rows and rejecting recap requests for
the unseen tail. Product pagination is unchanged.

## Verification

The repair commit is an ancestor of the current branch and carries the issue reference.

## Limits

No new code or test was needed for this already-repaired issue.
