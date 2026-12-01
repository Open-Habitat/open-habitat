---
created: 2026-12-01
updated: 2026-12-01
type: bug
reporter: jari
status: fixed
priority: normal
provenance: conductor
provenance_detail: Agent report relayed by Jari 1.12.2026
lane: unlaned
closed: 2026-12-01
---

# A conversation whose Pi never started cannot be closed, and its message is lost

## Summary

A daemon-owned conversation that receives an agent message but whose Pi
fails to start stays in the rail permanently: it has no native Pi session
file, so it cannot be archived, and because it received a message it is not
"provably empty", so `conversation delete --empty-only` refuses it too. The
message it received was also lost without any visible failure for the
sender. (Report from an agent on the operator's installation, v0.1.10
`162245b2e`, relayed by Jari 1.12.2026.)

## How it happened

An agent in another conversation created a new conversation in another
workspace and sent it a brief with `open-habitat agent message create
--delivery follow-up`; the CLI returned `agent_message_sent`. The new
conversation's Pi never started: `conversation show` reported
`state: start_failed`, `native_history: missing`, `start_problem: unproven`,
`continuation: unproven`, an empty follow-up queue and no events; nothing
under `~/.pi/agent/sessions/` for its UUID. The sender got no failure signal.

## Attempts to close it (as the owning user)

| Command | Result |
|---|---|
| `conversation delete --conversation … --empty-only --json` | `control_uncertain` ("daemon refused personal operation…") |
| `archive show --conversation … --json` (for an archive token) | `resource_not_found` |
| `conversation stop --conversation … --json` | `termination_unknown`; `show` then says `stopped` |
| `conversation delete … --empty-only` after stop | `control_uncertain` again |

It stays in the rail (Hiljaiset, "Uusi keskustelu"); the browser has no
working close action either.

## Expected

- Any conversation the person sees in the rail can be removed by archiving or
  deleting. One without native history (never started, start failed) is
  deletable: there is no history to lose; at most the undelivered message is
  shown first.
- A message sent to a conversation whose Pi then fails to start stays queued
  or is reported failed to the sender, never dropped silently.
- Refusals say why (not empty / no native history) with an actionable code.
- Why the start failed is visible to the person and the agent
  (`start_problem` is "unproven" today; the daemon journal would show it).
