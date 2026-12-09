---
created: 2026-12-09
updated: 2026-12-09
type: bug
reporter: conductor
status: untriaged
priority: normal
provenance: chat
source_ref: chat:conductor-0812/discarded-failed-run-stays-red
---

# A failed worker whose retained work was discarded can keep demanding attention

## Description

Maintainer 9.12.: a red (failed) worker kept showing among the conversation's workers and disturbed him. Taskfleet's `run discard` removes a failed run's worktree and branch but never changes its status, so the run stays 'failed' in `run list`. If the workers panel/pill keys its red attention state on status alone, a failed run that was handled (discarded, or harvested by a later run) stays red forever. Investigate what the panel reads, and make a failed run with no retained work (worktree and branch gone) stop demanding attention, while staying visible in history.
