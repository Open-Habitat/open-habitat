# Result

Already repaired on main by `cf603c404` ("docs(ui): refresh the generated reference").
The bundled new-shell text reference was regenerated for the Workspaces text change, so
`python3 scripts/generate-ui-reference.py --check` passes again.

## Verification

The repair commit is an ancestor of the current branch; the generated-reference check passes on the
current tree.

## Limits

No new code or test was needed for this already-repaired issue.
