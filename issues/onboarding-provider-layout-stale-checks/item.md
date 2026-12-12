---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed during synthetic browser verification
source_ref: taskfleet:01m9mvydbhed7d5r433zd0ct8y/test-observation:provider-login-layout-stale
originating_run: 01m9mvydbhed7d5r433zd0ct8y
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-12
commits:
- hash: b320af1a6
  summary: assert native credential readback and registry offers
---

# Onboarding provider-layout checks fail against the registry and key suffix UI

## Description

The synthetic `web/tests/provider-login-layout.spec.ts` suite is red on `main` (`53ccca067`) with the commands below. These cases are separate from Settings › AI; they exercise first-use onboarding.

```sh
umask 077
OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser \
  --spec provider-login-layout.spec.ts \
  --tag 'an API key saved|the site.s default is offered'
```

- Expanding the other options after a site suggestion produces ten visible choices, not the five the fixture expects. The test should check the suggested choice, the transition to the registry-backed options and a representative real alternate route, rather than a count from the pre-registry catalog.
- The synthetic DeepSeek key case failed on main before the display assertion: the row reported an unconfirmed outcome rather than `data-present=true`. It also has a stale display expectation: both main's inline component and the successful readback on the Settings worktree format a stored suffix as `…abcd`, whereas the assertion requires `sk-…abcd`. Check fixture prerequisites and the save/readback sequence separately. Assert the native receipt or suffix and that the full key is not exposed, without requiring a decorative prefix.

The stale assertions prevent this focused suite from distinguishing real onboarding failures from an expanded registry and a different masked display. Verify both cases on the synthetic host after updating the tests; no real provider or user's key is needed.

## Resolution

### 2026-12-12T11:47:46Z · @issuectl

The original trace shows 503 on both credential reads and writes. The fixture had Pi 1.9.0; the credential helper pins 1.10.0. The isolated helper read reproduces the version failure. With the pinned fixture, the updated onboarding browser spec confirms the save and native suffix without exposing the key.
