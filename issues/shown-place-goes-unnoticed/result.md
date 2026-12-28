# Result: a closing frame leads the eye to the place shown

The chosen round-1 direction, **Rajaus**, now runs when the agent opens a held
explanation or the person presses the reply's **Näytä / Show** button. The rest
of the view dims and four accent edges close in on the control: 690 ms from the
screen's edges, or 260 ms from 55 px away when the start point is within 300 px
of the control. A pointer-opened explanation does not move.

The reply line states where the control is in a green surface with the round's
direction arrow. The browser derives both from the visible control's real box
and updates them on resize and scroll; no location is stored in history or
written by the agent. The single status announcement includes the place.
Reduced motion shows the ready surface and the same place line without movement.

The frame takes no events, moves nothing in the layout, traps no focus and ends
at its final state on a key, press, typing, touch, wheel, scroll, resize or a
hidden tab without swallowing the event. It is cleaned up when the control is
lost, the conversation changes, the note leaves or a second offer replaces it.
It plays once per offer, not when placement is recomputed. `closingFrame` is a
small standalone function (`web/src/components/closingFrame.ts`); with no
start point it uses the near version, ready for the guide's step changes.

## Proof

- Unit: `closingFrame.test.ts` (near/far geometry, 260/690 ms, all
  interruptions without swallowing, hidden tab, reduced motion, final cleanup),
  `pinnedPlace.test.ts` (place and arrow), `PinnedNote.test.tsx` (frame starts
  and is let go when leaving or unmounted).
- Focused browser `agent-show.spec.ts` at normal speed: 16 passed (12 capture
  cases skipped). It covers the place line following resize/scroll and losing
  its arrow when hidden, key/pointer/natural end, auto offers with and without
  a draft, and a mid-motion press at 390, 1440 and 2560 px in both themes.
- Same motion cases at 4× CPU throttling (`OH_CPU_THROTTLE=4`,
  `OH_TIMEOUT_SCALE=4`, 2 workers): 8 passed.
- Frame capture at 4× CPU throttling, both themes and all three widths, plus
  the reply line in fi, en-US, en-GB, zh-CN, zh-TW and ja: 12 passed. Frames and
  logs are in `/var/tmp/agent-keep/closing-frame-eye-20261228/`.
- `scripts/test-web-fast.sh`: check, typecheck and 3,179 tests passed, including
  every catalog language, Explain texts and the generated UI skill reference.
  `python3 scripts/generate-ui-reference.py --check` passed.

## Changelog

Agent can show places: the explanation opened by the agent or its Show button
now draws a closing frame around the control, and the reply says where the
control is; reduced motion shows the same place line without movement.
