# Upgrading when the browser runtime returns

The upgrade now uses the authenticated inventories, not a missing path, to
recognize a metadata-only predecessor. It accepts a missing browser link, a
link backed by a verified older generation of the same installation, or the
verified successor link already in place. It refuses foreign paths and damaged
expected runtimes. The preview names the profile and reason before approving
maintenance. Activation uses the same checks against the pinned predecessor
even if `current` already moved.

## Proof

Tested code revision: `3af891d07`. Checks ran with `umask 077`.

- `scripts/test-focused.sh --area go --go-package ./internal/host` and
  `scripts/test-focused.sh --area go --go-package ./internal/cli` passed.
- The synthetic named v0.1.20 → v0.1.21 upgrade covers absent, historical
  inline, historical content-store, and already-selected browser links. It
  stops after `current` moves, rejects a different owner, continues with the
  same owner and approval, and returns `no_change` on an exact repeat. A
  v0.1.21 fixture with the repaired selection upgrades to the next release
  without changing its preserved historical link.
- Preview and execution both refuse unsupported additions, missing or corrupt
  expected runtimes, unrelated or damaged historical targets, and unsafe
  selector entries without starting maintenance. A disposable networkless
  root container also passed the named and refusal cases, the profile
  publication upgrade test with installed-style paths, and
  `TestUpgradeIronMigrationOwnership`.
- Negative control: restoring the predecessor runtime lookup during activation
  with a Go overlay reproduced the fenced stop on continuation for the absent
  and both historical-link cases.
- `scripts/test-focused.sh --area contracts` passed. No packaging inputs
  changed; `scripts/verify-release.sh` was not run.

## Review

GPT-6 Astra and independent verifier Claude Fable 5.2 found no defects in
selector authorization or retry. The verifier confirmed a release limit:
this fix cannot change the published v0.1.21 owner. A corrected path from
v0.1.20 needs a new successor that explicitly pins v0.1.20. The operator
guide now says so and explains the preview refusal when historical metadata
or payloads cannot be authenticated. No new release was cut. Review logging
receipt: `2026-12-18-llm-review-upgrade-optional-browser-runtime-selector`.

## Release rehearsal

The tests use authenticated synthetic payloads and the real journal and
selector code, not installed services or live entry checks. The installation
side should rehearse the next named release from both a normal v0.1.21 state
and the hand-repaired v0.1.21 state seen on a pilot installation. Keep the
historical link in the latter fixture. Verify successful activation, native
`host check`, and entry reopening through the authenticated owner. Rehearse
the site-key ownership migration separately as recorded in
`issues/iron-migration-key-copy-owner/result.md`.
