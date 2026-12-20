---
created: 2026-12-17
updated: 2026-12-20
type: feature
reporter: jari
status: wontfix
priority: normal
preparation: ready
lane: view-replies
closed: 2026-12-20
closed_by: conductor
---

# Answers from a view back to the conversation (review and other generative UI)

_Source: chat_

## Description

When an agent shows several files for review in a view (2–12 images, clips or documents), the person wants to answer each one: keep it, redo it, or a free comment. A view cannot send anything back to the conversation today, so answers are copied by hand. Quoting a card or file row into the message field exists; content inside the view does not.

Starting point: view content is written by the agent and is not trusted, and a user gesture inside the sandbox cannot be verified. One candidate: the transfer always starts from Habitat's own control (e.g. "Vie vastaukset viestiin" in the view header); Habitat fetches the view's answer summary over a narrow channel, the person sees the text in the message field before sending, nothing is ever sent automatically, and the text is length-bounded. Other candidates: declarative review components that Habitat renders from agent-supplied data; per-file answers directly on the offer card.

This is one case of generative UI (forms, choices, approvals). Next action: background research on how other products handle the return channel and safety, and a prototype round with several ideas. No implementation until the maintainer chooses.

## Acceptance Criteria

- [ ] Research report on generative UI return channels and safety, related to ADR 0032.
- [ ] Prototype round with several directions and a recommendation.
- [ ] Direction chosen; ADR amendment and implementation issues scoped.

## Comments

### 2026-12-17T15:02:01Z · @claude

Prototype round 1: design-system/prototypes/rounds/2026-12-17-nakyman-vastaukset-vq3m8t (NOTES.md has the recommendation and trust boundaries). Directions: 1 Otsakkeen painike (Habitat header button pulls the view's own summary over a narrow channel), 2 Habitat piirtää (declarative review data, Habitat draws the grid), 3 Kortin rivit (per-file answers on the offer card, gathered live into the field quote). Recommendation: 3, with 2's grid in the same offer's panel for larger sets; no new offer kind and no view-to-app channel; 1 deferred until forms are a real need. Open questions in NOTES.md: is review/approval/choice enough without forms; live gathering vs an explicit transfer step; where unsent answers live.

## Resolution

### 2026-12-20T10:19:22Z · @conductor

Closed by the maintainer 20.12.2026: the prototype round likely missed what the original request meant. The requester will be asked to describe the need in their own issue, which replaces this one.
