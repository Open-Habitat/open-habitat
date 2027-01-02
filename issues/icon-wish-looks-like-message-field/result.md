# Result: the icon wish does not take the page's dictation shortcut

## What changed

`Composer` now knows when it is an auxiliary field (the `field` prop used by
the icon wish). An auxiliary composer keeps its own microphone button and
accessible label, but it no longer installs the page-wide dictation
(`Ctrl+§`) or file (`Ctrl/⌘+P`) keyboard shortcuts. On a workspace page the
icon wish was the first and only composer, so pressing the dictation shortcut
started dictation into the icon wish instead of leaving the words for a
conversation. It no longer takes those page-wide words.

## Verification

- `web/src/components/composer/Composer.test.tsx`: an auxiliary field ignores
  the page dictation shortcut while its own mic still starts dictation.
- `web/tests/lab-icon-wish-shortcut.spec.ts`: on a workspace page whose icon
  has not been chosen, `Ctrl+Backquote` starts no dictation in the icon wish
  and makes no Soniox session; after the plus opens a new conversation, the
  same shortcut starts dictation in its message field. The icon row fits 1280
  and 390 px. Review pictures are in
  `~/.local/state/oh-conductor/day-0102/narrow/{before,after}/icon-wish-*` in
  both themes.
- Focused `npx vitest run src/components/composer/Composer.test.tsx` passed.

## Design choice left open

The icon wish still uses the conversation composer's visual shape (*Liitä*,
*Sanele* and the round send arrow), so it can still look like the message
field, and the workspace page still has no message field of its own. Changing
its look, hiding the wish until asked, or adding a message field to the
workspace page is a design choice and is left for the maintainer.

## Solved by the Workspaces parts page

The workspace page now opens its parts closed. The icon wish is inside
*Asetukset → Kuvake* (the icon picker's ask-model action and its suggestions
row), so it is no longer the first field on the page and no message-like field
is shown until the person opens Settings. The page's head only names the
workspace and offers *Uusi keskustelu*. That addresses this issue's expected
outcome without changing the wish's own shape.

Caused-By: 3c0280f9936cea7139b7a3cda220d070448d55c5
