# Result

Already repaired on main by `e71692bf9` ("docs(issues): drop the link to the removed model list").
The companion row data no longer links to the removed `PiModelList.tsx` source, so Project View
validation passes.

## Verification

The repair commit is an ancestor of the current branch; `python3 scripts/validate-project-view.py`
reports the current tree valid.

## Limits

No new code or test was needed for this already-repaired issue.
