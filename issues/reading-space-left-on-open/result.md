# Result

A conversation opened at latest no longer reserves space when a saved work row shrinks. The layout hook uses the preceding reply position only once the view has followed live work, restored a reading place, or received reader input. A closing footer can still keep the settled transcript in place, and the protection against clamping a scrolled-up reader is unchanged.

## Evidence

- The original spacing case passed 24 times on the old code at the two-worker limit, so jitter alone did not reproduce the reported failure here. A controlled 32 px resize of the saved work row reproduced the gap on both widths on the old code: 35 px instead of 3 px. The original spacing assertions remain in place.
- The fixed spacing case, including that resize, passed 12 times at each width with two Chromium workers, `OH_REPLY_DELAY_MS=60` and `OH_CPU_THROTTLE=2`.
- All 57 focused browser cases passed, including settlement frames, waiting-tail checks, reading and return, and the closing-footer cases. Both lab cases for returning to latest passed.
- `OH_WEB_WORKERS=2 scripts/test-web-fast.sh` passed the reference and catalog checks, lint, typecheck, and 3,249 tests.

## Changelog

- Reopening a saved conversation no longer leaves an empty gap above a reply as its work row settles.
