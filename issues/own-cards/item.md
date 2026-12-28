---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: wontfix
priority: normal
related: ['@memory-pressure-visible']
preparation: pending
closed: 2026-12-28
closed_by: jari
---

# Cards of one's own, made by the agent

## Description

A person wants something of their own in view in Habitat: what is expected of them today, how many answers wait, a number they follow. Today an agent can make a view, but it is opened, not kept in sight, and nothing the person or their agent makes can take a place in the interface.

An own card: the agent writes a small description of the card (texts, figures, curves, rings) in the person's own files, the person pins it, and Habitat draws it with its own parts. No code of the card runs in the page, a card cannot act, and a cloned repository cannot bring one in.

## Decisions

- jari: 28.12.2026: yes, a prototype round of own cards the agent makes; the content is drawn by Habitat, nothing runs in the page.

## Next action

Choose a home for the card in [round 1](result.md): a rail entry, one page for all cards, or the start of a conversation. Decide whether pinning also approves the stated schedule and how long a removed card can be restored. The first version only shows and is updated by a schedule or an agent; programs that run all the time are a later step with their own permission and limits.

## Acceptance Criteria

- [ ] A person gets a card by asking for it in words, pins it themselves and removes it themselves.
- [ ] A card shows when its figures were read; an old, missing or broken one says so and disturbs nothing else.
- [ ] Nothing in a card runs, links out or presses anything, and nothing from a workspace is pinned by itself.
- [ ] An administrator can forbid the feature.

## Resolution

### 2026-12-28T19:03:55Z · @jari

28.12.2026: stopped after prototype round 1. A card that only shows figures is not what was asked for: the question was how a person or their agent could add working parts of their own to the interface. Nothing here is built. A new issue is filed if that question goes on.
