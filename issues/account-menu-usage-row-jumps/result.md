# Result

The account menu reserves the Usage row and its ring slots before the reading arrives. An account with no prior reading gets one placeholder; a successful empty reading hides the row from the next opening, not the current one. The browser remembers only the ring count for that account. On a failed read it never displays figures from an earlier reading, and Settings › Usage explains an empty or failed reading.

Warnings show on the rings without adding a line. Their full wording remains in the hover detail, the accessible name and Settings. A late server name fits on the Home line; a newly available administration entry or previously unconfirmed sound summary waits for the next opening. There is no storage row in this menu.

## Evidence

- Chromium recorded 385 frames across 20 openings at 1280 and 390 px in light and dark. The menu and every row kept exactly the same position and size through the delayed replies. Reduced motion isolates layout from the sheet's intentional entrance. The cases cover one to several rings, a warning, failed and empty replies, and a delayed server name, administration role and sound summary.
- Both focused lab specs passed (14 cases). Each of the four geometry cases also passed twice with `OH_CPU_THROTTLE=4` and `OH_REPLY_DELAY_MS=250`, with unchanged assertion timeouts.
- `scripts/test-web-fast.sh` passed the reference and catalog checks, lint, typecheck and all 3,246 tests. The focused Settings spec passed five cases and skipped its environment-gated Side Answer case. The focused sound test passed, including mute in the open menu.
- `OH_USAGE_FRAME_DIR` saves the placeholder and settled pictures and coordinates from `@account-menu-frames` in `web/tests/lab-subscription-usage.spec.ts`.

## Changelog

- The account menu stays in place while subscription rings load, even when a limit needs attention.
