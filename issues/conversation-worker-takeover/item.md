---
created: 2026-11-29
updated: 2026-12-02
type: feature
reporter: jari
status: done
priority: normal
provenance: conductor
provenance_detail: Jari's observation in the overnight conductor conversation 29.11.2026
preparation: ready
lane: worker-takeover-check
lane_seq: 1
closed: 2026-12-02
---

# Take over a conversation's workers, especially from an archived conversation

## Problem

When a conversation that conducts worker runs ends (handed off, archived, or
replaced by a fresh conversation), the runs it started keep going, but their
callbacks, questions and landings still point at the old conversation. A new
conversation has to adopt them by hand: read the handoff for full run ids, run
`taskfleet run show` and start its own `run wait` for each. On 29.11.2026 a
new conductor adopted nine runs this way, and the old conversation, still
alive, answered one run's question before the new one saw it, so two
conversations were deciding for the same worker.

## Proposal (Jari 29.11.2026, to be designed)

Open Habitat could offer taking over workers as its own action, especially
from an archived conversation: see the runs a conversation owns (spinoffs,
helpers, release drivers), move them to the current conversation so that
questions, completion wakes and the rail state follow, and make the old
conversation stop answering for them. Design first: what moves (creator
session, callback, open asks, helpers), what the old conversation shows
afterwards, and whether archiving offers it.

## Acceptance Criteria

- [x] Check the landed CLI takeover against ownership, wakes, asks, helpers and the agent guide; record evidence in `result.md`.
- [x] Track any larger remaining gap separately: @worker-takeover-native-handoff.

The prototype acceptance criterion was superseded by the CLI-only decision below.

## Decisions

### 2026-11-29T20:17:14Z · @jari

(via conductor) Jari 29.11.2026 (round 1): wrong direction, not a UI feature. A conversation takes workers over with a command-line tool: the new conductor announces it through the CLI, and the runs then appear at the bottom of the new conversation as its own. The workers need not know anything, and nothing is asked of the person. Handoffs in TODO files carry the run ids, so the next conductor runs the command.

### 2026-12-02T19:34:20Z · @jari

(via conductor) Jari 2.12.2026: check what remains after the CLI takeover (open-habitat agent run update) landed; close if nothing.
