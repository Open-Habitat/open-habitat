---
created: 2026-12-09
updated: 2026-12-10
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.14 r3 release-gate browser reporters
source_ref: taskfleet:01m9ecnsnxefz33n8t4f6kkf5s/gate:v0.1.14-r3-browser-git-identity
originating_run: 01m9ecnsnxefz33n8t4f6kkf5s
originating_run_kind: spinoff
closed: 2026-12-10
---

# Stale Git identity helper blocks the v0.1.14 r3 browser gate

## Description

The v0.1.14 r3 release gate on `4370f7220` recorded 49 unexpected ordinary browser results and 3 unexpected lab browser results. Both JSON reporters put every failure at `web/tests/git-identity-helper.ts:6`. The helper waits for a heading inside the Git identity panel, which `f67f5a39b` deliberately removed from onboarding. The onboarding step retains its own heading; the Settings section is unchanged.

## Reproduction

At the failing gate commit, run a focused onboarding spec that calls `confirmGitIdentity`, such as `onboarding-route-map.spec.ts`. The helper times out looking for the removed panel heading before it can confirm Git identity.

## Quick Test

Run the ordinary and lab specs that use the helper or touch Git identity with two workers, twice, and run the focused web checks.

## Acceptance Criteria

- [x] The helper waits for the onboarding step heading, and no onboarding test expects the removed panel heading or landmark.
- [x] All selected ordinary and lab specs pass twice with two workers, and focused web checks pass.
