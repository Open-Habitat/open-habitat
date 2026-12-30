# Result

A desktop mouse tap focuses **Done** after release. Enter also finishes from
passive focus, including the transcript, the live text and the dictation bar.
Other fields, controls the person moved to, and dialogs keep their own Enter.
A button that merely retained focus from before dictation does not activate.
Finishing returns to the message field with the caret after the inserted words;
that Enter, including repeats until release, cannot send the draft. Escape
still discards it.

## Evidence

- Before: a real microphone click failed to leave Done focused in both desktop
  Chromium and WebKit. Immediate Enter was ignored in Chromium; WebKit could
  still finish from its fallback focus. A real click that focused the transcript
  during dictation made Enter do nothing in both engines.
- After: 12 host-backed passes across desktop Chromium and WebKit for mouse and
  keyboard starts, transcript/live-text/bar clicks, caret placement, no send,
  and hold-to-finish. These used synthetic microphone input and speech replies,
  not Soniox or a physical phone.
- Both focused specs passed in Chromium (26 cases), including phone widths,
  Escape, the question's own field, keyboard shortcuts and accessibility.
  The shortcut, Escape and question-writing cases also passed in WebKit (3).
- The five desktop Enter cases passed three repeats each in Chromium with
  `OH_CPU_THROTTLE=4` and `OH_REPLY_DELAY_MS=250`, with no changed timeouts.
- `scripts/test-web-fast.sh` passed the generated UI reference, lint,
  typecheck and all 3,241 unit, component and catalog checks.

## Changelog

- On desktop, Enter finishes dictation even when focus is on the transcript or another non-interactive part of the page, without sending the message.
