Verdict: safe-to-bump

## Compatibility and supply chain

The [release notes](https://github.com/Open-Habitat/taskfleet/releases/tag/v0.26.1)
and [four-commit diff](https://github.com/Open-Habitat/taskfleet/compare/v0.26.0...v0.26.1)
show one migration for callers: detached `run create --notify` hooks now run
from the run directory, so checkout-relative paths must become absolute.
Open Habitat supplies no such hook at `a37a9a51f` (the schedule CLI's
`--notify` is unrelated). No change to the list/show JSON consumed here.

Headless supervision no longer depends on the caller's working directory
being accessible to the service manager. If boot fails, Taskfleet normally
stops the identified worker, records failure and keeps the checkout. A retry
with the same key finds that run. Cancellation can now stop owned workers
without a supervisor; `worker_stop_failed` means cancellation was recorded
but shutdown is unconfirmed. These are fixes, not a required Habitat adapter
change. See upstream `crates/taskfleet/src/run/{supervisor_spawn,create,cancel,worker}.rs`
and `tests/creation_reliability.rs` under the same crate in the diff.

- [GitHub release metadata](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.26.1):
  latest stable at review, published 2026-12-12 21:45:36 UTC, about 90 minutes
  old. Same release publisher as [0.26.0](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.26.0).
  The release was mutable and GitHub did not mark the tag's commit verified.
  Both archive attestation lookups returned 404; no independent provenance
  verified. Matching release checksums prove byte consistency, not authorship.
- crates.io version records for [taskfleet](https://crates.io/api/v1/crates/taskfleet/0.26.1)
  and [taskfleet-core](https://crates.io/api/v1/crates/taskfleet-core/0.26.1),
  compared with their 0.26.0 records: neither yanked, same publisher ID,
  repository and MIT licence, no declared Rust minimum. Only these workspace
  versions changed in [Cargo.lock](https://github.com/Open-Habitat/taskfleet/blob/v0.26.1/Cargo.lock).
  All 174 registry dependency versions and checksums match the prior graph;
  no git crates, new dependencies or bundled licence changes. LICENSE unchanged.
- This is a prebuilt Rust CLI, not an npm package. No npm signature,
  provenance, engines, native Node addon or install lifecycle applies. The
  builder extracts just the executable, not the upstream shell installer;
  no Rust toolchain needed. Node 22.23.5 and workmux 0.1.278 stay pinned
  ([core lock](../../runtime/core/artifact-lock.json)).

## Linux payloads

Downloaded both releases' GNU Linux `.tar.xz` assets. All four matched their
`.sha256` files and GitHub asset digests. `readelf` showed unchanged dynamic
library requirements per target (libc, libgcc_s, loader; highest GLIBC symbol
version 2.34). Bytes below are upstream download and extracted executable,
not the final recompressed core archive.

| Target / asset architecture | Download 0.26.0 → 0.26.1 | ELF 0.26.0 → 0.26.1 | New archive SHA-256 |
| --- | ---: | ---: | --- |
| linux-amd64 / x86_64 | 2,731,652 → 2,740,120 | 9,739,472 → 9,758,592 | `80caaf096de0493880defc534ba514832a805bebfec4426ad1141b1db1e18e1a` |
| linux-arm64 / aarch64 | 2,444,940 → 2,451,736 | 8,803,888 → 8,835,056 | `f2aa49c6b4a0c7ddd0f6303e2aa11a5f3d553be626912edaf6740152d240e4aa` |

In an isolated amd64 smoke check, `version --output json` reported 0.26.1,
commit `ee5e29a1d5a1adb337b56631a73b41c2d71ba3cb` and 14 skills all at
0.26.1. `skill install --agent pi` produced exactly those names. Arm64 was
inspected, not executed. No core build or worker lifecycle test in this review.

## Mechanical bump and proof

Generate only the Taskfleet entry in `runtime/core/artifact-lock.json` with
[the lock writer](../../scripts/rust-tool-lock.py) (stdout is one record):

```sh
python3 scripts/rust-tool-lock.py taskfleet Open-Habitat/taskfleet v0.26.1 \
  taskfleet-x86_64-unknown-linux-gnu.tar.xz taskfleet-aarch64-unknown-linux-gnu.tar.xz \
  '{asset_stem}/taskfleet'
```

Check the commit and both targets above, refresh commit-qualified source URLs,
verify LICENSE SHA-256 `4b3e68f175af4696e2617c7273e508abc9e97aa0a34c9c4fb427868536734032`
and Cargo.lock SHA-256 `48c55a2e04b3f2d846ba2516eef1230a511a8024b59fcf0201e5d7663b6d8cae`,
and expect identical regenerated crate/SPDX records. Raise `CoreAgentTools`
in `internal/host/release_closure_linux.go` and the versions fixture in
`internal/host/release_closure_linux_test.go`. No Taskfleet source patch,
package-lock, browser lock, optional profile or separate checked-in notice
change. [The builder](../../scripts/rust-tools-runtime.py) rechecks crate
membership and licences, retains notices, checks binary identity and generates
skills and component/file records. Rebuild both cores, never reuse the old ones.

Per [TESTING.md](../../TESTING.md) and [archive verification](../../docs/operations.md#build-and-verify-runtime-archives-development-releases):

1. Run `python3 scripts/test-profile-runtime-build.py` for target parity and
   `go test ./internal/host -run 'TestReleaseClosureCoreAgentTools|TestReleaseCoreAgentToolsObserved'`
   for closure and host drift detection.
2. On each native target run `./scripts/build-core-runtime.sh --target TARGET NEW_ABSOLUTE_DIR`,
   then `OH_CORE_ARTIFACT_DIR=NEW_ABSOLUTE_DIR go test -count=1 ./internal/host -run TestReleaseClosureBuiltCore`.
   Verify the new manifest with `runtime-release manifest` and matching-platform integrations.
3. In a disposable home and repository with the built agent tools last on a
   controlled PATH, check Pi RPC `get_commands` and skill precedence, create a
   headless spinoff from a private working directory, observe list/show and
   cancel it. Verify the worker actually exits, not just its recorded status.

## Product reach and optional follow-up

[Core policy](../../runtime/core/AGENTS.md) makes this the fallback for every
installation, not an override of personal tools. `runtime/core/taskfleet-skills.mjs`
exposes the updated fan-out and two spinoff guides. `internal/daemon/host-context.md`
and `helpers-context.md` guide delegation; `internal/daemon/taskfleet_list_linux.go`
and `spinoffs_linux.go` feed Workers from native runs (the version gate accepts
0.26.1). `internal/daemon/process_taskfleet_linux.go` associates processes with
runs. Fewer failed starts and orphan workers benefit these views directly.

No new command or UI is required. Separately, Workers could distinguish a
supervisor boot failure from a failed task and explain that the checkout
remains. First verify which failure reason survives `run show` versus only
appearing on create stderr. Map a stable reason through the daemon and
`contracts/v1` to the Workers view, with a synthetic failed-run test; do not
infer a stopped process from cancellation alone or expose raw logs.
