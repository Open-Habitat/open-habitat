---
created: 2026-12-29
updated: 2026-12-29
type: bug
reporter: jari
status: testing
priority: high
provenance: chat
source_ref: taskfleet:01mb06c3wf3eargrtev6y65t4p/issue
originating_run: 01mb06c3wf3eargrtev6y65t4p
originating_run_kind: spinoff
---

# A handoff asks the person to stop the agent's own waits

## Description

A person pressed *Continue in a new conversation* and got a dialog asking them to stop seven background processes. All seven were waiting for Taskfleet runs, which move to the new conversation on their own.

A live wait and permission to stop its enclosing process are different facts. A wrapper can be waiting now and still have work to do afterward. Taskfleet 0.37.0 lets agents wait through routine context notices without a wrapper, so Habitat does not need to guess what a shell program does.

## Acceptance Criteria

- [x] A plain `taskfleet run wait` for this conversation's own runs, including with `--ignore-context-notices`, stops at handoff or archive without asking. A wrapper or a wait whose ownership cannot be proved still asks.
- [x] A live Taskfleet wait counts in worker rows and reminders, and an exit-notifying wait can keep the conversation in *Running* after the reply, even inside a wrapper or before further work. When the wait ends and nothing else holds the conversation, it moves to *Your turn*.
- [x] The handoff dialog names each process and what may be lost, keeps the command behind a press, and says that the runs move on their own. Only work actually stopped is named to the successor.
- [x] Agent guides recommend the plain wait with `--ignore-context-notices` and explain that stopping a wrapped wait needs the person's agreement.
