---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed in the ordinary browser test suite
source_ref: taskfleet:01mba1eernsv7644h0rz8fccnc/browser-tests-stale-pi-sdk
originating_run: 01mba1eernsv7644h0rz8fccnc
originating_run_kind: spinoff
---

# Browser tests accept a stale Pi SDK after a pin update

## Description

After a Pi pin changes, an existing checkout can still have the previous Pi SDK in the test fixture’s node_modules. Playwright checked only whether the SDK entry file existed. The synthetic host started and invoked production helpers that require the new pin, so recap saves, credentials, models and context failed as though the product had regressed. On the same helper and Node, recap save fails with the stale 1.11.0 fixture and persists with 1.12.0. Prepare the checkout-local SDK for browser runs and reject a mismatch before running cases.
