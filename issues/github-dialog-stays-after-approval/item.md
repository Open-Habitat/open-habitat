---
created: 2026-12-28
updated: 2026-12-31
type: bug
status: testing
priority: low
---

# The GitHub sign-in dialog once stayed open after approval

## Description

In one whole browser run on `664458a89` (28.12.2026) the case `@local-github picks, searches and clones a private repository from a local account` failed: five seconds after the fixture approved the sign-in, `local-github-dialog` was still open. The other 1,517 cases of that run passed.

It did not come back: 15 repeats alone, 15 with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250`, and 75 repeats of the three `@local-github` cases beside eight busy processes on 16 cores all passed. The trace of the failed run was overwritten by the repeats, so what the dialog showed is not known.

One reading fits the code but is not proven. In `web/src/app/LocalGitHubSettings.tsx` the poll treats any single failed read of the attempt, and any failed account read after completion, as the end: it shows the error and stops polling. A momentary failure would then leave a person whose GitHub sign-in succeeded looking at an error until they close the dialog, which reads the state again.

## Next action

If it fails again, keep `error-context.md` and the trace before any repeat. Independently, decide whether one failed read should be tried again while the attempt is still valid.

## Acceptance Criteria

- [ ] One failed read of the attempt or the account does not end a sign-in that succeeds, shown with a test that fails one read.
- [ ] A real failure, a cancelled attempt and a changed attempt still end it at once.
