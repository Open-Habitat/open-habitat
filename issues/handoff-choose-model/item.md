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
- [ ] Go and browser tests.
