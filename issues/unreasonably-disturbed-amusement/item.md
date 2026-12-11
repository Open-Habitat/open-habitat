---
created: 2026-12-11
updated: 2026-12-11
type: bug
reporter: conductor
status: untriaged
priority: normal
provenance: other
provenance_detail: worker report
source_ref: taskfleet:01m9jdg61m158dscz3ks8yz66h/crdownload
---

# TestBrowserActionsNative fails at the .crdownload artifact check on a current Chrome

## Description

Seen by the run that fixed click-text-no-href: TestBrowserActionsNative fails before its text-click section with an 'Unconfirmed .crdownload' artifact (internal/browserhost browser_actions_linux_test.go around line 503) on the development host's current Chrome. Not caused by that change. Find whether Chrome's download naming changed or the test's expectation is stale.
