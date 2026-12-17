# First-message layout: diagnosis and fix

On the release baseline `49a8b33e7f35f59a8039e717020595f1dc1e1ac8` (AMD64 Chromium, instrumented spec, unchanged app and assertions), one of 12 runs of `390 creating` reproduced the gate failure: 0.066437 against the existing 0.05 bound. The original gate reported 0.066426. On the worker's unchanged starting commit `6ca2b7b2e`, five runs passed at 0.035739–0.047951, so a short repeat alone would have missed it.

This happened after Send, not during viewport setup. When the created conversation opened, its first worker inventory was still pending. The empty worker row added 32 px plus its 9 px gap above the composer. The input stayed at `y=800`, but the stack's top moved from `y=800` to `y=759`, a 0.015144 shift entry. The empty result removed the reservation. In the failing run that shared a frame with the emerging agent turn changing geometry and the user bubble narrowing as its waiting mark gave way to saved metadata. Chromium counted 0.044208 for that frame, with the stack, turn row, user bubble and title among the sources. The bubble's text moved right by about 32 px; the input and message text's vertical position stayed fixed.

Skip the blank reservation only in the mounted view that began as a creation. It cannot have pre-existing workers to reserve room for; actual background work still renders. Opening an existing conversation retains the reservation. The lab test now checks for an unexpected placeholder mount and records source rectangles, without excluding inputs, sources or frames or raising the shift bound. The new assertion caught the old placeholder on all three runs against the release baseline.

## Verification

On the tested fix commit `9b2565f415d82ddbdd498aee29c5b9b1a756bf3a`, Chromium passed all 20 first-message runs (five per viewport/phase). The 390 px creating case measured 0.015508–0.017244; the opened case measured 0.011881–0.016615. Eight additional creating runs with seeded response jitter passed (0.015508–0.027009). The delayed worker/turn-action checks on existing conversations passed at both widths, as did the composer focus and first-message title lab cases. The fast web check passed static checks and all 2,703 tests.

The browser commands ran from `web/` under the shared browser suite lock, with `OH_BROWSER_WORKERS=3` and the test harness's private scratch and restrictive umask:

```sh
npx playwright test --config playwright.lab.config.ts tests/lab-first-message-flicker.spec.ts --reporter=line --repeat-each=5
OH_REPLY_SEED=19b9c9ae5d1525c6 OH_REPLY_DELAY_MS=60 npx playwright test --config playwright.lab.config.ts tests/lab-first-message-flicker.spec.ts --grep '390 creating' --reporter=line --repeat-each=8
npx playwright test tests/turn-changes.spec.ts --grep 'delayed turn actions' --reporter=line
npx playwright test --config playwright.lab.config.ts tests/lab-composer-focus.spec.ts tests/lab-first-message-title.spec.ts --reporter=line
```

The baseline repeat used the same first-message command with `--grep '390 creating' --repeat-each=12` on the release app, or `--repeat-each=5` on the unchanged worker checkout. Fast check: `./scripts/test-web-fast.sh` from the root. This is focused synthetic evidence, not a clean release gate on the integrated tree or production verification.
