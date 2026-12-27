---
created: 2026-12-26
updated: 2026-12-27
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@explain-mode-unnoticed', '@server-browser-hard-to-find']
preparation: ready
lane: explain
lane_seq: 20
---

# The agent can bring a place or an explanation into view when asked

A person asks the agent "open the browser so that I see it" or "where is that", and it comes into view. The maintainer has allowed it (@server-browser-hard-to-find and @explain-mode-unnoticed, 26.12.2026): by itself only if the person still looks at the same conversation, otherwise the reply has a *Näytä* button. One command serves both: bringing a place such as the server browser into view, and pointing at one control with a held explanation (@explanation-in-ordinary-use).

## Next action

It is a new capability of the agent, so first its decision record: which places and controls can be named, how the host knows that the person still looks at the same conversation, what the agent gets back, and what the command can never do (it shows, it does not press, choose or send). Then the command, the event to the browser, the row in the history and the agent's guide. An independent review.

## Acceptance Criteria

- [ ] Asked to, the agent brings the server browser into view beside the conversation the person is looking at.
- [ ] When the person has moved elsewhere, nothing on their screen changes and the reply has the button.
- [ ] Asked where something is, the agent points at it with a held explanation; a control that cannot be shown is answered in words.
- [ ] Neither a wake, a worker nor another person's message can bring anything into view.
