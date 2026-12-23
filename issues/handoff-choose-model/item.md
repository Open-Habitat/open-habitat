---
created: 2026-12-23
updated: 2026-12-23
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@handoff-continue-left-workers-and-source']
lane: handoff-continue-left-workers-and-source
preparation: ready
---

# Let a Jatkumo continue on another model

_Source: chat_

## Description

A Jatkumo handoff starts the successor with the source conversation's current model (`conversation_handoff_linux.go`, `get_state` → `conversationCreateBody`). A conversation's model cannot be changed mid-conversation, so a handoff cannot move work to a newer model: on a pilot installation the maintainer wanted to continue a conductor conversation from Opus 5.5 on Opus 5.6 and had no way to do it.

## Expected

The agent can offer a handoff that continues on a different model (`agent handoff create --provider P --model M [--thinking T]`), validated against the person's available models when offered and again when continued; the card says which model the next conversation uses ("Jatkuu mallilla Opus 5.6"). Without the options, today's behaviour (same model) stays.

## Acceptance Criteria

- [x] CLI and contract accept an optional model choice on handoff create; unknown or unavailable model is refused with a clear error at offer time, and at continue time falls back to refusing with a message (never silently another model).
- [x] Card shows the successor's model when it differs.
- [x] Guide text tells agents how to offer a handoff to another model when the person asks.
- [x] Go and browser tests.

## Comments

### 2026-12-23T20:15:48Z · @worker

An explicit Jatkumo model is checked against the native catalog both when offered and when continued. Before giving Pi the opening prompt, Habitat checks that the new Pi process reports the requested provider, model and any explicit thinking level. No model flags still means the source model. Worker ownership and source retirement still wait for native proof of the opening.

The 14 existing handoff browser cases passed. The new case passed three consecutive runs: it showed the model name, refused after the model was removed, left the source unchanged, and opened on the exact choice when it was available again. Focused race-enabled Go, contracts, web lint and typecheck, 345 focused web tests and 200 Pi companion tests passed. Independent review hardened the offer fence for held messages and made Pi startup refusals report the model problem. No installed system was changed; pilot verification remains.
