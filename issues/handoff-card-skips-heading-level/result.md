# Result: the handoff offer title is a level-2 heading

`HandoffCard` in `web/src/app/ConversationHandoff.tsx` now draws its offer
title as `<h2>` instead of `<h3>`. The visual weight is unchanged because
`.ah-handoff-title` keeps the body size, weight 650 and zero margin. The
conversation's `<h1>` title is now followed directly by the offer's level-2
heading instead of skipping level 2.

## Verification

- `ConversationHandoff.test.tsx` checks the card exposes its offer title as a
  level-2 heading and renders no `<h3>`.
- `web/tests/lab-handoff-heading.spec.ts` opens a real synthetic handoff offer
  on a conversation page, checks the level-2 heading and asserts axe
  `heading-order` reports no violation. Review pictures are in
  `~/.local/state/oh-conductor/day-0102/narrow/{before,after}/handoff-card-*`
  in both themes.
- Focused `npx vitest run src/app/ConversationHandoff.test.tsx` passed.

## Limits

None found; the title looks the same and only the heading level changed.
