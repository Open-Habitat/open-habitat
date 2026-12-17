---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: open
priority: high
preparation: ready
lane: handoff-moves-workers
---

# Jatkumo refuses while workers are running instead of moving them to the new conversation

_Source: chat_

## Description

Jatkumo (conversation handoff) refuses to continue while the conversation has active Taskfleet workers: the button is replaced by "Jatka tässä, kunnes työntekijä on valmis. Sen työtä tai odotusta ei siirretty." (`internal/daemon/conversation_handoff_linux.go`, `handoff_worker_active`). A conductor conversation almost always has workers running when it reaches a phase boundary, so the handoff is unusable exactly where it is most needed. Observed 17.12.2026 with six workers running: the maintainer could not continue, and the fallback was to paste the prompt into a new conversation by hand and adopt the runs with `open-habitat agent run update`.

The pieces exist: `agent run update --current --run …` moves runs to another conversation (`internal/daemon/run_owners_linux.go`, `takeOverRuns`), and the handoff already starts the successor with a prepared prompt.

## Expected

When the person continues, the handoff moves the conversation's active workers to the new conversation as part of the same step, and the new conversation knows which runs it now owns (the prompt or a Habitat line names them) so it starts its own waits and answers their questions. The old conversation's waiting tool processes are the old agent's; the guide tells the agent to stop its own waits before offering a handoff (they are only waits), and the handoff refuses only for other live processes. Open worker questions keep their id and deadline. The earlier gap recorded in `worker-takeover-native-handoff` (old waits and answers stay possible after a takeover) is acceptable when the old conversation is being retired by the handoff.

## Acceptance Criteria

- [ ] A conversation with active workers can be continued; the workers appear in the new conversation's worker list and rail, not in the old one.
- [ ] The successor's first turn knows the run ids it now owns.
- [ ] A worker that asks a question after the handoff reaches the new conversation.
- [ ] The agent guide tells the agent to stop its own `taskfleet run wait` processes before offering a handoff; other live processes still block with today's message.
- [ ] Browser test: offer with a fake active run, continue, worker listed in the successor.
