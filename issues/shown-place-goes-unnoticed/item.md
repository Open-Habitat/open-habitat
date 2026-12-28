---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: jari
status: testing
priority: high
related: ['@agent-shows-a-place', '@guide-new-person-by-pointing', '@explain-mode-unnoticed']
preparation: ready
---

# The place the agent shows goes unnoticed at the edge of the screen

## Description

The maintainer tried *Agent can show places* with a user (28.12.2026). The explanation appeared at the upper left of the screen all at once, and the user still did not notice that anything had happened there. It would be better with an animation that takes the person's attention to the right place on the screen.

The person has just asked and is looking at the reply or the message field, at the bottom or in the middle. The box is drawn at its control, often at the far edge. Its only motion is the raised surface growing from the control (`enter` in `web/src/components/PinnedNote.tsx`, 220 ms); the round for `explain-mode-unnoticed` had already seen that this is over in about 50 ms for the eye. Nothing connects the place where the person looks to the place that is shown.

This is about an explanation the agent opens. One the person opens by staying on a control with the pointer is already where they look.

## Next action

A prototype round on how the eye is led there. The chosen motion also serves the step-by-step guidance (`guide-new-person-by-pointing`), where the pointing moves from one control to the next.

## Acceptance Criteria

- [ ] A person who looks at the reply or the message field sees that something happened and where, at any distance and edge of the screen, on a desktop and on a phone.
- [ ] With reduced motion the same is told in another way, without movement across the screen.
- [ ] Typing, focus and what is being pressed are not disturbed, and the person can act at once.

## Decisions

### 2026-12-28T12:41:23Z · @jari

28.12.2026, round 1: direction 2, **Rajaus**: the rest of the view dims for a moment and a frame closes in on the control. (The recommendation was *Jälki*.)
