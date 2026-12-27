---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@quick-model-choice']
---

# The ready model list includes Fable

## Description

An account that has not made a model list of its own starts from a ready one. For Anthropic it has Opus and Sonnet but not Fable. The maintainer (27.12.2026): Fable belongs to the ready list too.

`modelListEntries` in `internal/daemon/pi_model_list_linux.go` leaves Fable out on purpose. That is changed; Haiku stays out.

## Acceptance Criteria

- [ ] The ready list has the newest Fable, Opus and Sonnet of the person's Anthropic connection, Fable only where the connection really offers it.
- [ ] The model a new conversation starts with does not change, and background work still never uses Fable.
- [ ] A list the person has chosen is not changed.
