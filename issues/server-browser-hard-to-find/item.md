---
created: 2026-12-25
updated: 2026-12-26
type: bug
reporter: jari
status: open
priority: normal
related: ['@first-conversation-hard-to-find']
lane: unlaned
preparation: ready
provenance: chat
source_ref: chat:2026-12-22/users-meeting
blocked_by: ['@workspaces-page']
---

# People do not find the server browser's button

Two people at a pilot installation could not find the button for the server browser, although they had used it before or knew it exists (users' meeting, 22.12.2026). It is in the rail, at the top left. One of them thinks it got lost as the interface around it changed, and suggests making it visually stronger.

Earlier work moved it and gave it its own icon (`rail-icons-tuotokset-oma-selain`, `phone-rail-nav-crowds-lists`), and the rail's lists were given the space on a phone. A stronger button must not take that back.

## Next action

Every choice is made. Implementation is in @workspaces-page, @waiting-row-reply-line, @arrive-where-you-were and @agent-shows-a-place.

## Acceptance Criteria

- [x] The maintainer has chosen a direction from a prototype.
- [ ] A person who needs to sign in to a website finds the server browser, also on a phone.

## Decisions

### 2026-12-25T10:34:51Z · @jari

(via conductor) 25.12.2026, on round 1: riff further from the recommendation (direction 1). But everything in the rail's upper left is in its way equally important, so the browser should not simply outrank the others. Also consider that a person can write to the agent "open the browser so that I see it" and it comes into view.

### 2026-12-26T05:16:12Z · @jari

(via conductor) 26.12.2026, on round 2: direction 2, Oma reuna, is chosen. The places live in a strip of their own at the rail's edge. Round 3 riffs on that strip and keeps round 2's version, unchanged, as its fourth.

### 2026-12-26T05:20:31Z · @conductor

Maintainer 26.12.2026: an agent may bring the server browser into view beside the conversation when the person asks for it. On the conditions the question named (round 2's): by itself only if the person still looks at the same conversation; otherwise the reply has a Näytä button. It is a new capability of the agent, one command shared with showing an explained control (explain-mode-unnoticed), and needs its decision record before implementation. Next action: that record and the implementation after v0.1.27; the strip of places goes on in round 3.

### 2026-12-26T06:47:59Z · @jari

26.12.2026, round 3 of the strip: **Kevyt** is the right one. The strip holds only the places, names on one line. Next to riff on: the workspaces as a place of their own in the strip, a button like the others.

### 2026-12-26T12:49:22Z · @jari

26.12.2026, round 4 of the strip: direction 1, **Sivu**, is really good. The page of workspaces covers what the front page used to be as a view, and is better than it. Next to riff on: what the page contains, with round 4's page as the fourth version, the starting point.

### 2026-12-26T15:27:11Z · @jari

26.12.2026, round 5 of the page of workspaces: **Odottavat** is good, but the page should not hold much interaction: that happens in the conversations themselves. So a question is not answered on the page. Next to riff on: could the page also have one larger archive, shared by all workspaces?

### 2026-12-26T16:13:48Z · @jari

26.12.2026, round 6 of the page of workspaces: **Alla** is the best. He asks whether this can now go to implementation; it does.
