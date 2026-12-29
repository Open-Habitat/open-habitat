---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: in-progress
priority: high
provenance: chat
source_ref: taskfleet:01mb06c3wf3eargrtev6y65t4p/issue
originating_run: 01mb06c3wf3eargrtev6y65t4p
originating_run_kind: spinoff
---

# A handoff asks the person to stop the agent's own waits

## Description

A person pressed *Continue in a new conversation* and got the confirmation dialog listing seven background processes with their shell commands. It said their unfinished work and logs might be lost and offered *Continue and stop*. All seven were only waits for Taskfleet runs, which move to the new conversation by themselves.

Habitat recognised a wait only from the process's own command text. Waits started through a small loop script were therefore treated as work by the handoff, the same blindness made Habitat remind the agent that nothing was waiting for its runs, and the wait appeared as a background process row of its own.

A process that does nothing but wait for this conversation's own runs should be a wait however it was started: stopped without a question at a handoff, not counted as work in the background rows, and counted as a wait in the reminder. What it does should be judged from what runs (for example a tree holding a live `taskfleet run wait` for this conversation's runs, with only shells and sleeps besides it). A script that waits and then does something (`taskfleet run wait … && ./deploy.sh`, or a loop that writes a file at the end) is work and must still be asked about. Where the two cannot be told apart, ask truthfully.

The same recognition holds the rail row in Running after the reply while a pure wrapped wait runs, and does not count a wait followed by work as a wait.

In the handoff dialog, name each process by its name and say in plain words what is lost; keep the command behind a press. Runs that move by themselves should be said to move.

## Acceptance Criteria

- [x] A pure wait, direct or wrapped, is stopped at a handoff without a question, is not listed as a work process in the background rows, counts as a wait in the reminder, and keeps the rail row in Running after the reply; a wait followed by work is not a wait, and the row moves to Your turn when the wait ends and nothing else holds it.
- [x] A wait followed by work, a process mixing wait and work, and a wait for another conversation's run are still work that asks before stopping.
- [x] A process that ends during the handoff and a stopped handoff naming what stopped are handled truthfully.
- [x] The handoff dialog names processes and what is lost in plain words, keeps the command behind a press, and says that runs move on their own.
- [x] Agent guides describe how to start waits so Habitat recognises them.
