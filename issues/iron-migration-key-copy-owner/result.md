# Iron migration copy ownership

`copyRecord` creates a private temporary file and sets iron's UID, GID and
exact `0660` mode on its descriptor before publishing it. Metadata, close or
rename failure does not publish the copy. Existing entry checks are unchanged;
root ownership is not an exception. With the old directory gone, migration
leaves a previously repaired destination alone and activation continues through
normal verification.

## Proof

Tested code revision: `9cc466e8d`. All runs used `umask 077`.

- `scripts/test-focused.sh --area go --go-package ./internal/host` and
  `scripts/test-focused.sh --area go --go-package ./internal/cli` passed.
- The host command also passed with `GOFLAGS="-v -exec=<root-test-wrapper>"`,
  where the wrapper ran only `^TestUpgradeIronMigrationOwnership$` as root
  (`-test.run` passed to the test binary). The gateway and iron UIDs are
  distinct from each other and from root. The test is selected by the existing
  root-container runner's `Upgrade.*` pattern for future runs.
- The root test accepts a gateway-owned old tree with a synthetic site key,
  checks copy ownership and mode immediately after publication (before tree
  repair), then resumes the same interrupted upgrade and completes. It checks
  source bytes, inode, modification time, owner, group and mode. A pre-repaired
  destination is not rewritten. An unrelated root-owned file stops activation
  with entry still fenced; the ordinary tests still cover link refusals.
- Negative control: the same root command with a Go overlay dropping only
  `Fchown` on the fresh copy failed both fresh migration and the post-copy
  interruption case. The latter saw the root-owned published record.
- `scripts/test-focused.sh --area contracts` passed. No packaging or unit
  inputs changed; `scripts/verify-release.sh` was not run.

## Review

GPT-6 Astra and independent verifier Claude Fable 5.2 found no defects in
this change. The review checked ownership before rename, unchanged entry
refusals, retry and the repaired-layout activation path. Review logging receipt:
`2026-12-18-llm-review-iron-migration-key-copy-owner`.

## Limits

The test uses the real migration and upgrade driver with synthetic acceptance
and entry-opening callbacks, not native systemd, listeners or installed-host
verification. It models process interruption, not power-loss durability. No
live service or release was changed. The next staging upgrade should confirm
native `host check` and entry reopening through the authenticated owner before
rollout.
