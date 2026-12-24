# Result

The wake chip can disappear without changing the wake code or lowering the transcript. Reading-position code retains the space by measuring how much the viewport grew, so a different chip gets the same protection. It is not a permanent blank row.

## Proof and limits

`web/tests/next-waiting-row.spec.ts` schedules a synthetic wake and witnesses the chip close without the earlier message falling on any Chromium frame at 1440 and 390 CSS pixels. The chip closure adds 35 px and 41 px of retained space respectively. An unregistered composer row tests the same rule without an application event; both the manual closure and an automatic closure with the spacer disabled move the reply by the full 66 px. See `issues/error-settlement-extra-work-strip-fall/result.md` for the common review and limits.

## Decisions for later review

- **Use a local layout observation, not the wake lifecycle.** A chip can leave on a different frame from the native answer. Keeping the space where it actually went away holds the reader in either order. The existing top-aligned first conversation needs no spacer while it fits.
