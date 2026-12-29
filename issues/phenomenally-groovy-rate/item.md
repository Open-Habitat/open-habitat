---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Analysis of a red ordinary browser-suite case and its trace
source_ref: taskfleet:01mb00n13ww4hxvh8nw6sd2yav/report:site-text-pi-onboarding-scenario
originating_run: 01mb00n13ww4hxvh8nw6sd2yav
originating_run_kind: spinoff
---

# site-text browser case never selects the Pi-onboarding fixture scenario

## Description

`web/tests/site-text.spec.ts` sets `/fixture/pi-state?value=missing` before Bob signs in, then expects the new person's AI-account step to ask for Pi sign-in. It never sets `/fixture/scenario?value=pi-onboarding`.

In the synthetic browser host, the daemon's Pi status callback (`test/browser-host/main.go`) returns `"usable"` for the default `ready` scenario. It reads the `pi-state` file only in the `pi-onboarding` scenario. So the fixture request has no effect on `/api/v1/onboarding/pi/status`: Bob's page reads `usable` on his first workspace load and again after `repository-proceed`, marks AI account done on the onboarding map, and goes to the site-text step.

The product does not keep or reuse an older answer: the gateway proxies each status read and the daemon asks the fixture for the current state each time. The test could sometimes pass in the default scenario only because the AI step is briefly shown while the fresh status read is in flight or aborted; that transient state was never a missing Pi account. When the `usable` reply arrived before the assertion, the case failed.

## Expected

The case runs under the `pi-onboarding` scenario, as the other onboarding specs do, so `/fixture/pi-state?value=missing` produces a missing status and the new person's page shows the Pi sign-in step before the site-text step. A real new person with no AI account sees that step; the product does not let them pass it.

## Fix

Select `/fixture/scenario?value=pi-onboarding` before the first sign-in, with `/fixture/pi-state?value=usable` while the administrator prepares the publication so her settings remain reachable, then `/fixture/pi-state?value=missing` before Bob signs in. Restore the default `ready` scenario and `missing` state in the `finally` block.

The scenario switch advances the synthetic clock by one hour, so it must happen before that sign-in rather than after the administrator's session has been created; otherwise the administrator's confirmation window has expired. No timeout or assertion changes.
