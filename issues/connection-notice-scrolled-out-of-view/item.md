---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed as a failing synthetic lab browser case
source_ref: taskfleet:01mb01db6ny5k4cnwszep8bgck/observation:connection-notice-partly-out-of-view
originating_run: 01mb01db6ny5k4cnwszep8bgck
originating_run_kind: spinoff
---

# The connection notice can be partly out of view at 900 px

## Description

At 900 px in the synthetic lab suite, the connection notice `connection-interrupted` was found in the reconnecting state, but only 42.6 % of its title stayed in the viewport through all 5 seconds of the assertion. The notice appeared after a failed snapshot and a retry with the event stream still pending. Finnish and the other widths passed in that run, but the cause is not language- or width-specific.

## Next action

Find what moves the notice out of view in that state, reproduce it deliberately, and keep the whole notice readable at every width and in every language. The synthetic lab suite must fail without the fix and pass with it.
