---
created: 2026-12-27
updated: 2026-12-27
type: feature
reporter: jari
status: open
priority: normal
related: ['@graduate-new-shell']
preparation: pending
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
