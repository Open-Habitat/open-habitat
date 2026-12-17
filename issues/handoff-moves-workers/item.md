---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: testing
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

- [x] A conversation with active workers can be continued; the workers appear in the new conversation's worker list and rail, not in the old one.
- [x] The successor's first turn knows the run ids it now owns.
- [x] A worker that asks a question after the handoff reaches the new conversation.
- [x] The agent guide tells the agent to stop its own `taskfleet run wait` processes before offering a handoff; other live processes still block with today's message.
- [x] Browser test: offer with a fake active run, continue, worker listed in the successor.

## Comments

### 2026-12-17T12:14:15Z · @worker

Reproduced with a running synthetic worker at 1440 px and 390 px: Continue stayed on the source and displayed the worker refusal. A handoff now names the active runs in the successor’s first turn and changes Habitat ownership once there is native proof of that opening. Before that proof the source keeps the workers, so a failed opening cannot strand them. Taskfleet itself is read-only throughout the switch: open requests keep their original identity and deadline. Waits are per-agent processes, not part of the transfer; the offer guide tells the source to stop its own waits, and the successor starts new ones. Other live processes still block.

### 2026-12-17T12:31:59Z · @worker

Verification: both affected Chromium specs passed (19 tests), including a held opening, a refused dispatch, active-worker transfer at 1440 px and 390 px, an already-open question and one asked after the switch, and the unchanged refusal for an unrelated live process. Focused race-enabled Go checks passed with umask 077; web typecheck, lint, focused unit tests, and Pi companion tests passed. Independent review led to moving ownership only after native opening proof and separately from the source archive. Test-server verification remains.
