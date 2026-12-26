---
created: 2026-12-25
updated: 2026-12-26
type: bug
status: testing
priority: normal
lane: unlaned
preparation: ready
provenance: lab-test
source_ref: taskfleet:01maqby1h5npwy81z7ckgeqb4t/setup-page-after-failed-status-read
---

# A page loaded while the daemon is away shows the first-time setup

Third trial of the v0.1.27 candidate, 25.12.2026 (`0f32409a4`); the code is unchanged since v0.1.26.

When `/api/v1/onboarding/pi/status` fails twice within about half a second, a person with years of work sees *Sign in to an AI service* instead of their conversations, and still does more than a minute after the daemon is back. Returning to the tab or a reload fixes it. 2 of 2 with the daemon stopped; an ordinary restart or a freeze of 3–20 s did not cause it.

## Next action

A failed read does not say that a person has not been set up. Use the retry of `failed-first-read-hides-feature` (`web/src/app/readRetry.ts`) and show the ordinary "no connection" state meanwhile.

## Acceptance Criteria

- [x] A page loaded during an outage never offers first-time setup to an existing person, and recovers by itself.
