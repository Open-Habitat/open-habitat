---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01majn4ybs7q7st98ymy5jwg4d/gate-ai-rule-tests-use-installed-rules
originating_run: 01majn4ybs7q7st98ymy5jwg4d
originating_run_kind: spinoff
closed: 2026-12-24
---

# AI rule tests read the host's installed rules and fail on a clean host

## Description

On a clean host with no `/opt/open-habitat`, 21 `internal/daemon` tests fail. Most report `409 capability_off` ("Habitat can't read this site's rules") or find no models for a connected route. They pass on a machine where Open Habitat is installed, so ordinary development does not show it, and the next clean release gate will be red.

These fixtures build a `PiDevice` or controller without the synthetic marker (`FixtureHome`, `fixture`) and without a `siteRules` reader. The AI limits therefore read the installed operator file. With no trusted parent directory the reader correctly fails closed. Production behaviour is right; the fixtures should supply their own rules, as schedules now do in `ConversationHandlerWithFixtureRuntime`.

The AI limits landed after the commit whose pre-gate found the schedule failures, so that run did not include this.

## Reproduction

Run the tests with an empty `/opt` in a private mount namespace (`unshare -m`, then a tmpfs on `/opt`, then drop back to the ordinary user) through `scripts/test-focused.sh --area go --go-package ./internal/daemon`. The result was the same with and without the schedule fixture fix; with the installed `/opt` visible all 21 pass.

## Failing tests

- `TestAgentCredentialsAndIntegrationRoutes`
- `TestAgentPiLoginExactAttemptAndSeparateLease`
- `TestAgentModelsNativeDefaults`
- `TestCompactThroughPinnedPi`
- `TestPiAttemptSessionOwnershipAndRestart`
- `TestPiAttemptCarriesOnlyFixedRefusalReason`
- `TestRegisteredKeyShapesAndNativeRoutes`
- `TestAgentCannotChangeStoredProxyTokenWhileIronIsDown`
- `TestPiCredentialsNative`
- `TestPiCredentialsAPIOnlyReadinessAndReplacement`
- `TestPiCredentialsAnthropicAndDeepSeekNative`
- `TestPiCredentialsGoogleNative`
- `TestPiModelsDoNotResolveStoredKeys`
- `TestSeedSiteKeyWritesOnlyWhereAbsent`
- `TestSeedSiteKeyUsesRegionalAndNonSKRoutes`
- `TestSeedSiteKeyKeepsAKeySavedUnderTheLock`
- `TestPiModelsNativeDefault`
- `TestGiveSiteKeyReplacesOnlySiteCopies`
- `TestSiteKeyHandler`
- `TestSiteKeyIsGivenAsProxyToken`
- `TestProxyTokenForGoogleKeys`

## Acceptance Criteria

- [x] The listed tests pass on a host with no `/opt/open-habitat` and on one with an installation.
- [x] The production reader and its fail-closed behaviour are unchanged.
