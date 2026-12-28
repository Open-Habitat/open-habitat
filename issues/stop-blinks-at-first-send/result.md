# Stop stays through the first turn

Stop was removed when the composer already knew from live events that the turn was working, or when the held-message "starting" state changed hands to an active status. `BrowserConversation` now states one fact, `turnPending`, while this view's send window is reserved or its waiting messages are still owned by it. `Composer` keeps Stop mounted from that fact through the starting-to-working handover: as an agent stop when work is visible, and as the unsent stop before that. A press uses the existing deferred stop path, which waits for the pending send and aborts the turn once; the earlier repair still leaves Stop present but unavailable during a known stale status recheck.

The `pi-slow-start` lab cases run again at 1440 and 390 px with the `test.fixme` removed. The trace records both Stop removals and when the first turn ends, so a removal after the first turn has ended is distinguished from the blink. All 120 runs (60 repeats at each width) passed with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=stop60`, without lengthening the spec's timeout or weakening its assertion. The 6 `lab-send-flicker` cases, the focused `@stop-recheck` cases, the 80 Composer unit cases, and the focused held-message/creation unit cases passed. Synthetic lab and unit evidence only; no live installation was touched.

## Changelog

- Stop no longer disappears while a new conversation's first turn hands over from starting to working.

## Decisions for later review

- Use the existing send-window reservation as the stated fact across the handover rather than a timer or a retained timer-driven control. A long stale recheck still keeps Stop visible and unavailable, as in the earlier send-flicker repair.
