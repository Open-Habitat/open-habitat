---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mamrqj9wq2rf3an0zkz5xzvz/archive-test-restore-not-finished
originating_run: 01mamrqj9wq2rf3an0zkz5xzvz
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: b8c03c48c
  summary: 'test(web): wait for each restore to finish before the next archive'
---

# The archive notice test starts a new round before the restore is finished

## Description

The browser case "a failed helper read asks only when helpers may exist" in `web/tests/helper-archive-read-failure.spec.ts` sometimes fails with one archive request more than it expects, for example expected 4 and received 5.

**Cause.** The test starts a new round before the restore of the previous round is finished.

1. A restored conversation is back in the list at once, but its restore request is sent only after the archive before it has been answered. The test worked out its next expected number from the requests counted so far. When the restore had not been counted yet, that number was one too low.
2. The page returns to the conversation only after the restore is answered. On a slow browser that return can come after the next archive. The page then shows the archived conversation, where the archive notice is deliberately not shown, and the test waits for its Restore button until it times out.

**Reproduce.**

- Hold the reply to the second archive until the test has worked out its next number, then release it and wait for the restore request: expected 4, received 5.
- Count each request 400 ms late: the case fails every time.
- Run the case with the browser's CPU slowed four times: the Restore button is missing in about a third of the runs.

**Expected.** Each round waits for its restore's request and for the page to return to the conversation. The product sends each archive and each restore once.
