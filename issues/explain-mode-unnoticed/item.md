---
created: 2026-12-25
updated: 2026-12-26
type: improvement
reporter: jari
status: open
priority: normal
related: ['@first-conversation-hard-to-find']
lane: unlaned
preparation: ready
provenance: chat
source_ref: chat:2026-12-22/users-meeting
blocked_by: ['@explanation-in-ordinary-use', '@agent-shows-a-place']
---

# People do not learn that Explain mode exists

A regular user at a pilot installation did not know that Explain mode (*Selitä*) exists until it was shown to them (users' meeting, 22.12.2026). They think such hidden features should be brought out when the product is introduced.

The maintainer does not want a forced tour at first sign-in: a person comes to do something else and skips it. Things should be there to explore when the person wants to.

## Next action

Every choice is made. Implementation is in @explanation-in-ordinary-use (the browser) and @agent-shows-a-place (the agent's command).

## Acceptance Criteria

- [x] The maintainer has chosen a direction from a prototype.
- [ ] A person comes across Explain mode in ordinary use, without a tour or a dialog they have to close.

## Decisions

### 2026-12-25T10:39:35Z · @jari

(via conductor) 25.12.2026, on round 1: direction 2, Ihmetellessä. It is good because it extends what an ordinary pop-up does. Next: riff on the delays of its opening, on its closing and on the step into Explain mode; and could a person get into Explain mode by asking the agent, and how would that work?

### 2026-12-26T05:04:34Z · @jari

(via conductor) 26.12.2026, on round 2: direction 1, Kasvaa, with its proposed times: the name at 250 ms grows into the explanation at 1100 ms when the pointer stays. Next: an explanation the agent opens must not close the moment the mouse moves; riff on what holds it.

### 2026-12-26T12:57:01Z · @jari

26.12.2026, round 3: **Kiinnitetty** is good. He asks whether this makes a new component with the pointing in it, and whether to riff on how it looks with all the different components. Separately, and only as ideas for now: how a new user could be supported more in this way.

### 2026-12-26T15:34:51Z · @jari

26.12.2026, round 4: **Nosto** is the best look (the recommendation was *Viiva*); we could try it. Before that, a video in which every single component is shown with it.

### 2026-12-26T16:01:34Z · @jari

26.12.2026, on the video of Nosto on all 37 kinds of place: they are ok, to implementation.

## Comments

### 2026-12-26T15:56:37Z · @conductor

The video of *Nosto* on all 37 kinds of place is with the maintainer. Two faults of the prototype it showed, for the implementation to put right: the mark of a row that is partly under the list's fixed quick buttons is drawn over those buttons, and the raise that should take 220 ms is over in about 50 ms for the eye, because it grows from the edges of the screen instead of the box.
