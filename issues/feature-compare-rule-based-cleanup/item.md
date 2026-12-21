---
created: 2026-12-16
updated: 2026-12-21
type: feature
reporter: jari
status: testing
priority: normal
lane: worktree-cleanup-rules
preparation: pending
---

# Clean up finished worktrees by rule

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) clean up finished work by rules: merged worktrees and archived workspaces after a time, with the safety re-checked just before removal. One of them can restore a removed worktree within 30 days. Open Habitat has a batch cleanup that the person starts by hand, and Taskfleet has its own cleanup.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: whether automatic cleanup is wanted at all on a shared server; which rule and timing; what makes removal safe (uncommitted work, running workers, a state change since the check); and whether removal should be recoverable, given its disk cost.

## Decisions

### 2026-12-21T20:31:56Z · @jari

Jari 21.12.2026: this must be done. Next action: design (rule, timing, safety re-check just before removal: uncommitted work, running workers, state change since the check; recoverability vs disk cost; relation to Taskfleet 0.30's automatic discard of contained work), then a prototype of what the person sees, then implementation.
