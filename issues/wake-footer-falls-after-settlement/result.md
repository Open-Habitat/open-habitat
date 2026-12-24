# Result

The wake chip can disappear without changing the wake code or lowering the transcript. Reading-position code retains the space by measuring how much the viewport grew, so a different chip gets the same protection. It is not a permanent blank row.

## Proof and limits

`web/tests/next-waiting-row.spec.ts` schedules a synthetic wake, witnesses the chip close and checks the earlier message frame by frame at 1440 and 390 CSS pixels. A synthetic composer row with no application event exercises the same rule, and closes manually in the comparison case. See `issues/error-settlement-extra-work-strip-fall/result.md` for the common review and limits.

## Decisions for later review

- **Use a local layout observation, not the wake lifecycle.** A chip can leave on a different frame from the native answer. Keeping the space where it actually went away holds the reader in either order. The existing top-aligned first conversation needs no spacer while it fits.
