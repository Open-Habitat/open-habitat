---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: duplicate
priority: normal
provenance: chat
source_ref: taskfleet:01mak3jbkga6b20xmb4dwejk31/maintainer-report:browser-suite-lock-starvation
originating_run: 01mak3jbkga6b20xmb4dwejk31
originating_run_kind: spinoff
duplicate_of: browser-check-lock-starvation
closed: 2026-12-24
---

# Focused test lock lets consecutive runs starve queued waiters

## Description

The shared browser lock is retried every two seconds. A runner that repeatedly starts a new batch can reacquire it during that gap; four other workers waited up to 40 minutes behind consecutive capture batches. Admit modern waiters in the order they joined the queue, keep the bounded wait and holder status, and leave the same kernel flock in place for exclusion with older worktrees. A dead waiter or holder must not leave queue state that needs repair.

## Comments

### 2026-12-24T04:48:12Z · @intake

Reopened: An earlier canonical report on main covers the same FIFO starvation.

### 2026-12-24T04:48:13Z · @intake

Duplicate of browser-check-lock-starvation
