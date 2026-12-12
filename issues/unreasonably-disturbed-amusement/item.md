---
created: 2026-12-11
updated: 2026-12-12
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: worker report
source_ref: taskfleet:01m9jdg61m158dscz3ks8yz66h/crdownload
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# TestBrowserActionsNative fails at the .crdownload artifact check on a current Chrome

## Description

Seen by the run that fixed click-text-no-href: TestBrowserActionsNative fails before its text-click section with an 'Unconfirmed .crdownload' artifact (internal/browserhost browser_actions_linux_test.go around line 503) on the development host's current Chrome. Not caused by that change. Find whether Chrome's download naming changed or the test's expectation is stale.

## Decisions

### 2026-12-12T09:12:00Z · @jari

(via conductor) 12.12.2026 triage: accepted: bug analysis first, then a fix or a test update.

## Resolution

### 2026-12-12T09:24:42Z · @issuectl

Fixed the fixture to assert cancellation and no finished output, not synchronous cleanup of Chrome intermediates. Verified with the pinned headless shell and full Chrome; see result.md.
