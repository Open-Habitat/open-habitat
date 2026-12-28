# Stop stays through the first turn

Stop was removed when the composer already knew from live events that the turn was working, or when the held-message "starting" state changed hands to an active status. `BrowserConversation` now states one fact, `turnPending`, while this view's send window is reserved or its waiting messages are still owned by it. `Composer` keeps Stop mounted from that fact through the starting-to-working handover: as an agent stop when work is visible, and as the unsent stop before that. An early press names the pending command (or the held batch) and keeps those IDs until the daemon can act. If that prompt has settled, the same Stop cannot interrupt the next turn. An admitted opening bubble can stay visible while native history is unavailable, but it no longer keeps Stop mounted after settlement. Stop remains unavailable during a known stale status recheck.

The `pi-slow-start` lab cases run again at 1440 and 390 px with the `test.fixme` removed. The trace records both Stop removals and when the first turn ends, so a removal after the first turn has ended is distinguished from the blink. All 120 runs (60 repeats at each width) passed with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=stop60`, without lengthening the spec's timeout or weakening its assertion. The 6 `lab-send-flicker` cases, the focused `@stop-recheck` cases, the 80 Composer unit cases, and the focused held-message/creation unit cases passed. Synthetic lab and unit evidence only; no live installation was touched.

## Review verification

- Before the repair, the late Stop request had no target after a later turn had started. With native history withheld, an admitted bubble also kept Stop visible after idle status. Both browser tests reproduced their failures before the fix.
- A separate browser probe caught the opposite edge during the repair: admission can arrive before any status of its turn. Stop now stays through that readback only for a message this view had already shown as waiting, and a press in that gap still stops the intended prompt. A later visit with a presentation-only bubble does not take that path.
- Daemon tests check that a direct command can be stopped by its own ID, and held-stop tests still cover rejecting a different batch or later turn.
- The 59 focused ordinary browser cases passed. Under 4× CPU throttling and up to 250 ms reply jitter, the 10 selected ordinary cases passed three repeats each; the slow-start Stop trace passed three repeats at both 1440 and 390 px. The waiting-Stop spec now holds the fixture's Pi startup through the press instead of spending a fixed six-second startup window while checking the same UI.
- A broader lab run passed 12 of 13; the mobile start-page layout shift also failed on unmodified baseline `f99151304` in three repeats and is tracked separately in @phone-first-message-layout-jump.

## Changelog

- Stop stays in place while the first turn starts, stops only the turn it was pressed for, and disappears when that turn ends even if history is slow.

## Decisions for later review

- Use the existing send-window reservation as the stated fact across the handover rather than a timer or a retained timer-driven control. A long stale recheck still keeps Stop visible and unavailable, as in the earlier send-flicker repair.
