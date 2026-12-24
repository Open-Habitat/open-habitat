# Result

## What changed

- `docs/decisions/adr-0052-conversation-owns-what-runs.md`, status Proposed, registered in `docs/decisions/index.md`: the inventory of what a conversation can have running, waiting or owed, the one-owner rule, what each kind does on archive, handoff, taking over and undo, what the person sees, rare cases, and the order of work.
- This issue, with the Finnish explanation and four questions for Jari at the top.
- No product code.

## Proof

- The fault is in the code as read: `archiveInput` commits the annotation and then calls `stopIfIdle`, which stops only what `classify` calls idle, and `classify` calls a Pi with a background process busy (`internal/daemon/archive_linux.go`, `pi_activity_linux.go`). Nothing was run to reproduce it.
- The handoff refusal for any live process is `handoffWork` in `conversation_handoff_linux.go`.
- `python3 scripts/validate-project-view.py` passes with the ADR registered; `git diff --check` is clean.
- Second opinion from another model family (GPT-6 Astra, one call, receipt `2026-12-24-worktree-technical-decision-conversation-ownership-adr`). It found the model sound and raised ten points. Its two claims about this repository's code were checked and hold: `piRPC.close` discards the companion's shutdown reply, and the companion answers "stopped" without reading each kill's result.

## Limits

- The inventory is a code reading. Not read: what happens to wakes and workers of conversations in a workspace moved to the Trash.
- That a process detached from bash outlives a single Pi stop is concluded from finding no per-Pi containment in the daemon; it was not tried.
- The reviewer's claims about Taskfleet's source (cancel can return before the worker has ended; cancel does not reach separately created child runs) were not verified. The ADR makes them a precondition of the worker slice.
- No prototype of the confirmation; its wording is the brief's example extended.

## Decisions for later review

| Choice | Alternative | Why |
|---|---|---|
| Processes stop with a named list; the successor's agent decides about starting again | Habitat restarts from the recorded command; user units with a recorded owner | A command is not safe to repeat because it ran once; user units would be a second process manager beside pi-processes |
| No registry; one read-only function over the existing records | A store of owners | The records exist; a second one could disagree with them |
| The daemon decides whether to ask, by refusing an archive that did not agree to the exact instances | A separate preflight read in the browser | One answer, and a process started in between is asked about |
| In a handoff, processes stop when the person agrees, before the opening is sent | Stop after the opening is proven (the first draft); gate the successor until transfer is done (reviewer) | The successor must not be told to start a server whose port is still held; a gate is machinery for a rare failed opening |
| A working worker is stopped by an archive after being named | Let it finish; refuse the archive | Its report would wake nobody and its question would wait for nobody. Question 1 for Jari; it is Habitat's first write into Taskfleet |
| Archive refused when Taskfleet is installed but unreadable, from the worker slice on | Archive with a note, as today | Otherwise a worker can stay running under an archived owner. Question 3 for Jari; it reverses part of an earlier fix for conversations that never had helpers |
| First slice not behind an experiment | Default-off experiment | With the switch off the product keeps the fault. Question 4 for Jari |
| Sharing named in the confirmation as slice 3 | In slice 1 (reviewer) | Slice 1 stays the smallest fix of what was met; ending memberships on archive is existing, decided behaviour |
| Detached processes and crash orphans are named as outside the guarantee | A cgroup per Pi now | It changes how Pi relates to the daemon's unit and needs its own decision; nobody has reported meeting it |
