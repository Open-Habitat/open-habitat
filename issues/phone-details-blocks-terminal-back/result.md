# Result

Opening the terminal on a phone dismisses conversation Details when the dock
opens, so the popover no longer covers Back. If the panel cannot open, Details
stays as it was. Desktop dock behavior is unchanged.

## Verification

The isolated 360 × 640 touch Chromium regression in
`web/tests/lab-phone-header.spec.ts` failed before the fix: the in-viewport
Back button could not receive a tap because Details intercepted pointer events.
With the fix, tapping Back closes the terminal, returns to the same
conversation, and leaves Details available to open again.

- Focused web checks passed: static checks and 2,466 unit/component tests.
- Under the browser suite lock, all 32 cases in `lab-phone-header.spec.ts`,
  `browser-shell.spec.ts`, and `side-panel-reading-place.spec.ts` passed,
  including the existing header accessibility checks and desktop terminal
  navigation. The new regression also passed three consecutive repeats.

No real-device or live-account testing, deployment, or push.
