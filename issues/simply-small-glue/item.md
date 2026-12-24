---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: focused browser verification
source_ref: taskfleet:01majq7twpczbnkektmw6kptee/focused-browser-cancel-leaves-vite
originating_run: 01majq7twpczbnkektmw6kptee
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Cancelling a focused browser run can leave Vite listening on its test port

## Description

Cancelling a focused browser run can release the test locks while leaving its
Vite dev server listening. A subsequent focused run then fails before running
the browser cases: Playwright reports that its dev-server URL is already in use.

## Reproduction

Start `scripts/test-focused.sh --area browser --spec account-settings.spec.ts`
with a bounded `timeout`, let the Chromium cases begin, and send TERM to that
invocation's `timeout` process. Run the same command again. In the observed run,
the first invocation's Vite process still held the default port after
cancellation; its working directory and command belonged to the cancelled
checkout. Terminating that process and choosing a fresh `OH_PORT_BASE` let
verification continue. A previous diagnostic run also reported an orphaned
Vite listener in `issues/dictation-phone-geometry-flake/result.md`.

## Acceptance Criteria

- [x] Cancelling a focused browser run shuts down its own Vite listener before releasing the run locks, without touching unrelated processes.
- [x] A subsequent run can use the same test ports without manual cleanup.

## Resolution

### 2026-12-24T04:51:31Z · @issuectl

The detached-listener regression proves both locks stay held through teardown. In Chromium, TERM closed Vite, left an unrelated listener running, and a later check passed on the same ports without cleanup.
