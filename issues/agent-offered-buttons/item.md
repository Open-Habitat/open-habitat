---
created: 2026-12-25
updated: 2026-12-26
type: feature
reporter: jari
status: wontfix
priority: normal
related: ['@explain-mode-unnoticed', '@server-browser-hard-to-find']
lane: unlaned
preparation: pending
provenance: chat
source_ref: chat:2026-12-25/agent-offered-buttons
closed: 2026-12-26
closed_by: jari
---

# An agent offers buttons of its own in the conversation

In several places lately a small piece of function would have been good for the agent to offer: opening the server browser, signing in to a site, opening a page of Habitat, trying a command again. The maintainer's idea (25.12.2026): an agent could offer buttons of its own in the conversation, whose function the agent itself has programmed.

It is an idea to prototype, not a decision to build.

## What has to be found out

- What a person would use it for, in work they really do, and where a button is better than writing a word to the agent.
- What a press does: sends a prepared message to the agent, opens a place in Habitat, or runs something the agent wrote without a model's turn. They differ in what they cost and in what can go wrong.
- What the person sees before pressing, so that a button cannot do something else than it says, and after it: at work, done, failed, how to stop it, whether it can be pressed again.
- How long a button lives: after a day, after an upgrade, after the files it needs have changed, in an archived conversation.
- What a button may not do without asking, and what it is in a shared conversation, where somebody else would press it.

## Next action

On round 1 (26.12.2026) the maintainer leaned to direction 2, the script, without deciding to build it, and asked when the script runs and how the agent's loop gets to know about it. Round 2 answers that; he chooses from it, see `result.md`.

## Acceptance Criteria

- [ ] The maintainer has seen the round and decided whether and in which form this goes on.

## Resolution

### 2026-12-26T13:00:29Z · @jari

Jari 26.12.2026: not built. It would only help when the person has to be present at the moment the script runs, and for that the agent can run it on request or give a ready !command to copy. The two prototype rounds stay as they are.
