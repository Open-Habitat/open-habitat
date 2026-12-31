---
created: 2026-12-31
updated: 2026-12-31
type: bug
reporter: jari
status: testing
priority: normal
related: ['@handoff-asks-about-own-waits']
preparation: ready
lane: unlaned
---

# A handoff still asks before stopping a plain wait on another run

## Description

A person pressed *Continue in a new conversation* on 0.5.0 and got the red *Continue and stop* dialog for one background process. It said that unfinished work and logs could be lost. The process was a plain `taskfleet run wait <run> --ignore-context-notices --output json`, which only reads: stopping it loses nothing, and a new wait gives the same answer.

The run was a live child of a run the conversation owns (a release driver's own worker), so `handoff-asks-about-own-waits` could not prove that it belonged to the conversation and asked. The proof is not what makes stopping safe. The plain command form is: a direct wait changes nothing, whoever owns the run.

The dialog also says the same thing twice: once in the process card and again under it.

## Acceptance Criteria

- [x] A plain direct `taskfleet run wait` never raises the question at handoff or archive, whoever owns the run. A wrapper, or a command that does something after the wait, still asks.
- [x] A wait on a run that does not move with the handoff is still named to the successor, with its command, so that it can start its own.
- [x] The dialog states once what may be lost.
