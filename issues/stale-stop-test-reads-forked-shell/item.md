---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: testing
priority: normal
lane: unlaned
---

# The stale stop test reads a member before it becomes sleep

## Description

`TestResourceStopNativeJob` failed a release gate at `process-resource-job.test.mjs:40`: `/proc/<pid>/stat` showed `(sh) R`, the test wanted `(sleep)`. The product is not at fault: the lines before it had already passed (the stale stop was refused and no signal was sent).

`/bin/sleep .5 & echo "$!"` prints the number as soon as the shell has forked, before the child becomes `sleep`. Repeating only that fixture 400 times gave `sh` in 127 and 111 reads on an idle machine and in 281 under load. The assertion is there to show that the member still lives, so it now accepts both names.
