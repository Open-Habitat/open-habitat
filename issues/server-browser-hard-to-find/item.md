---
created: 2026-12-25
updated: 2026-12-25
type: bug
reporter: jari
status: open
priority: normal
related: ['@first-conversation-hard-to-find']
lane: unlaned
preparation: pending
provenance: chat
source_ref: chat:2026-12-22/users-meeting
---

# People do not find the server browser's button

Two people at a pilot installation could not find the button for the server browser, although they had used it before or knew it exists (users' meeting, 22.12.2026). It is in the rail, at the top left. One of them thinks it got lost as the interface around it changed, and suggests making it visually stronger.

Earlier work moved it and gave it its own icon (`rail-icons-tuotokset-oma-selain`, `phone-rail-nav-crowds-lists`), and the rail's lists were given the space on a phone. A stronger button must not take that back.

## Next action

The maintainer chooses a direction from round 2. The directions, their costs and the decisions to make are in `result.md` and the round's `NOTES.md`.

## Acceptance Criteria

- [ ] The maintainer has chosen a direction from a prototype.
- [ ] A person who needs to sign in to a website finds the server browser, also on a phone.

## Decisions

### 2026-12-25T10:34:51Z · @jari

(via conductor) 25.12.2026, on round 1: riff further from the recommendation (direction 1). But everything in the rail's upper left is in its way equally important, so the browser should not simply outrank the others. Also consider that a person can write to the agent "open the browser so that I see it" and it comes into view.
