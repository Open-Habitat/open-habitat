---
created: 2026-12-16
updated: 2026-12-22
type: feature
reporter: jari
status: testing
priority: normal
lane: worktree-cleanup-rules
preparation: ready
---

# Clean up finished worktrees by rule

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) clean up finished work by rules: merged worktrees and archived workspaces after a time, with the safety re-checked just before removal. One of them can restore a removed worktree within 30 days. Open Habitat has a batch cleanup that the person starts by hand, and Taskfleet has its own cleanup.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: whether automatic cleanup is wanted at all on a shared server; which rule and timing; what makes removal safe (uncommitted work, running workers, a state change since the check); and whether removal should be recoverable, given its disk cost.

## Decisions

### 2026-12-21T20:31:56Z · @jari

Jari 21.12.2026: this must be done. Next action: design (rule, timing, safety re-check just before removal: uncommitted work, running workers, state change since the check; recoverability vs disk cost; relation to Taskfleet 0.30's automatic discard of contained work), then a prototype of what the person sees, then implementation.

### 2026-12-22T12:39:04Z · @conductor

Jari 22.12.2026 on prototype round 1: direction 1 Kertoo jälkeen (Habitat removes a qualifying worktree after its week and the start page reports the result), without shipping 3 Kysyy as an intermediate step. Conductor defaults for the round's other questions, for later review: a worktree with ignored files (even known regenerable ones such as node_modules) is not removed yet; restore recreates the worktree from its preserved branch, no Trash copy. Next action: implement behind its own experimental switch, off by default; automatic removal ships only with the concurrent-write safety the design requires proven by tests.

## Comments

### 2026-12-22T13:20:55Z · @worker

Trial on a test server: enable Worktree cleanup rule in Settings › Experimental features, then open Storage and preview the rule before enabling it separately. Use disposable Git worktrees: a clean, locally contained checkout should get an advisory review date; a checkout with an ignored build directory, untracked data, an active process, or Taskfleet ownership should stay with its reason. Check that the same date and Keep/Undo appear on its workspace page. Stop the rule there and verify that Storage no longer shows dates and still offers the existing manual batch. The start page shows the check result while the rule is enabled.

No checkout should disappear or free quota in this trial. The browser test at 1440 and 390 px uses an injected completed-removal receipt for the result and Restore flow; Go tests exercise actual checkout recreation from a synthetic receipt and preserve writes at both the former path and the fresh checkout. Do not remove anything just to create a receipt. Automatic removal requires separate consent, fresh publication and use checks, and proof that a late native write cannot be lost through the final unlink and interrupted recovery.
