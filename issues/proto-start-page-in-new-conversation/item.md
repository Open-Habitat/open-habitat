---
created: 2026-12-27
updated: 2026-12-28
type: feature
reporter: jari
status: done
priority: normal
related: ['@graduate-new-shell']
preparation: ready
closed: 2026-12-28
---

# The chosen workspace's start page in a new conversation

## Description

The page of a new conversation has a large empty area above the workspace's name and the workspace buttons. The maintainer (27.12.2026, trying the new layout): the chosen workspace's start page could stand there, and change when another workspace is chosen. To be prototyped, for the version after v0.3.0.

A repository can describe its start page in `.agents/start-page.md`: an introduction and goals, each with what one gets, its steps and a prepared first message. Today it is met on the workspace's own page.

## Next action

A prototype round with its video. The maintainer chooses a direction before anything is built.

## Acceptance Criteria

- [ ] The round shows genuinely different answers to how much of the start page the new conversation carries, in a workspace with a start page and in one without.
- [ ] Changing the workspace changes the content without moving the message field or losing typed text.
- [ ] Desktop and phone, light and dark.

## Decision

The maintainer chose *Koko sivu* (2, the whole start page) of round `2026-12-27-aloitussivu-1` on 27.12.2026, "at this point still": the introduction and the goals fill the empty area above the workspace's name and scroll by themselves. Seeing how it feels in daily use may lead to the folded line (3) later, so keep the content one component that either could show.

What the round proposed in every direction holds: a goal's message comes to the field to be edited and is not sent; text already typed is only added to, and only when the person says so; the content steps aside behind a line when one begins to write and returns when the field is emptied; a workspace without a start page shows nothing in its place.

Next: implementation, for the version after v0.3.0. In the round the heading *Mitä haluat tehdä?* stands too close to the button above it.

## Comments

### 2026-12-28T00:46:15Z · @worker

Implemented in @start-page-in-new-conversation: the chosen Koko sivu direction ships as an ordinary feature with the start page above the new conversation's workspace name, tests and screenshots. Closing the prototype.
