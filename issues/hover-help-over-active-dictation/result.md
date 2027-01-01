# Result: hover and focus help stay out of active dictation

## What changed

In `web/src/components/OrdinaryExplanations.tsx`:

- `partOf` returns nothing for a control inside `.ah-crow-dictating`, so
  hovering Send or another composer control while dictating opens no
  explanation box over the dictation.
- `PointerHelp` observes the open control's ancestors for class/style/hidden
  changes and closes its box when the control becomes hidden or goes under
  `.ah-crow-dictating`. A box opened by hover or focus on an assist control
  now leaves when dictation starts and the control hides beneath the bar.

Accessible names stay on the controls; the dictation bar's own cancel and
finish controls keep their quick tooltips.

## Verification

- `web/src/components/OrdinaryExplanations.test.tsx`: a control under
  `.ah-crow-dictating` is not explained, and an open box closes when its row
  gains the dictating class.
- `web/tests/lab-dictation-help.spec.ts`: focus the commands button, open its
  help, start dictation with `Ctrl+Backquote`. The Komennot box used to stay
  over the active dictation bar; now no ordinary box or tooltip remains, and
  hovering Send while dictating opens none. After cancelling, all four
  composer aids still have non-empty accessible names. Review pictures are in
  `~/.local/state/oh-conductor/day-0102/narrow/{before,after}/dictation-help-*`
  in both themes.
- Focused `npx vitest run src/components/OrdinaryExplanations.test.tsx`
  passed.

Caused-By: c7eed31b6a7bd4db4cdf18b359d61d1cfbf8ac81
