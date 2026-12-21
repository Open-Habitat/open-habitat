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

## Installed-host proof

A disposable Ubuntu 24.04 arm64 VM was installed from published v0.1.20
assets verified against the immutable release metadata. The running gateway
accepted a synthetic Anthropic site key through `admin ai-key set`; the old
iron tree belonged to the gateway. A synthetic token in iron's test registry
returned HTTP 200 from a private in-guest TLS provider through the installed
iron tunnel. An unregistered token returned 401 from the same provider.
No external provider was contacted or key value logged.

The qualified Taskfleet transitions needed two hops. The first used the
published v0.1.22 product and runtime bytes with a lab manifest naming the
exact v0.1.20 predecessor and its `isolated-4` transition; this was not the
published v0.1.22 manifest, which names v0.1.21. The second targeted the
main build at `5dfe94c19030`, with core and integrations built for arm64 from
that revision and the `isolated-5` transition. Both used `host upgrade` to
preview the plan and stage the successor owner before activating it.

On the first hop, the successor owner was killed at `verifying`. The selector
already pointed to the successor; `host operation show` reported the same
approved plan still `running`, and iron's migrated copy already had owner and
group `open-habitat-iron` and mode `0660`. Retrying the identical command with
the staged owner and original approval completed the same operation. No
repair to the journal, state tree, or selector was needed.

**Passed.** Both hops returned `upgraded` with a `completed` operation,
selected the intended generation, and passed all 25 `host check` checks. The
broker, gateway, and iron were active, and the HTTPS entry returned 200. After
each hop, the iron copy was still `open-habitat-iron:open-habitat-iron` with
mode `0660`; its bytes and the gateway's source matched the original record.
The same token still returned 200 through iron, with 401 for the unregistered
control. The VM was destroyed and its removal verified; incremental hosting
and provider charges were both zero.

## Limits

The regression interrupts after the key copy but before the directory rename;
the native test interrupts later, after activation and before verification
finishes. Neither is a power-loss test. The lab used a synthetic token, not
an onboarding flow, and did not touch a production site.
