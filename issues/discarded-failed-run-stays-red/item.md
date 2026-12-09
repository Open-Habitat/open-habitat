---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: fixed
priority: high
provenance: chat
source_ref: chat:conductor-0812/discarded-failed-run-stays-red
lane: unlaned
preparation: ready
closed: 2026-12-09
commits:
- hash: 9417239ca
  summary: 'fix: stop asking about failed workers without retained work'
---

# A failed worker whose retained work was discarded can keep demanding attention

## Description

Maintainer 9.12.: a red (failed) worker kept showing among the conversation's workers and disturbed him. Taskfleet's `run discard` removes a failed run's worktree and branch but never changes its status, so the run stays 'failed' in `run list`. If the workers panel/pill keys its red attention state on status alone, a failed run that was handled (discarded, or harvested by a later run) stays red forever. Investigate what the panel reads, and make a failed run with no retained work (worktree and branch gone) stop demanding attention, while staying visible in history.

## Comments

### 2026-12-09T04:16:47Z · @jari

(via conductor) Confirmed by the maintainer 9.12.: the handled failed run still shows red in the workers panel, with its Käsittele (handle) button, after its worktree and branch were discarded.

### 2026-12-09T04:36:18Z · @worker

Patch and regression coverage prepared. The standard fast web check hit an unrelated Biome formatting failure also present on main, filed as deeply-screeching-verse. Leaving this issue open pending landing.
