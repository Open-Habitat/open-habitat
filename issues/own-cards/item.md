---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: open
priority: normal
related: ['@memory-pressure-visible']
---

# Cards of one's own, made by the agent

## Description

A person wants something of their own in view in Habitat: what is expected of them today, how many answers wait, a number they follow. Today an agent can make a view, but it is opened, not kept in sight, and nothing the person or their agent makes can take a place in the interface.

An own card: the agent writes a small description of the card (texts, figures, curves, rings) in the person's own files, the person pins it, and Habitat draws it with its own parts. No code of the card runs in the page, a card cannot act, and a cloned repository cannot bring one in.

## Decisions

- 28.12.2026 (jari): yes, a prototype round. It starts when the direction of the server's state (@memory-pressure-visible) is chosen, because both can share the same curves, lights and rings.

## Next action

Prototype round: how one asks for a card, sees it before pinning, where it lives beside the rail and on a phone, how old its figures are, a card that broke, and removing it. The first version only shows and is updated by a schedule or an agent; programs that run all the time are a later step with their own permission and limits.

## Acceptance Criteria

- [ ] A person gets a card by asking for it in words, pins it themselves and removes it themselves.
- [ ] A card shows when its figures were read; an old, missing or broken one says so and disturbs nothing else.
- [ ] Nothing in a card runs, links out or presses anything, and nothing from a workspace is pinned by itself.
- [ ] An administrator can forbid the feature.
