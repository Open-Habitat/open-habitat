Verdict: needs-work

Keep 0.1.278 until Taskfleet can guarantee a Git branch checkout or refuse
incompatible repositories before creating a worker. Both new Linux binaries
package cleanly at the archive level. The blocker is automatic Jujutsu (jj)
selection, introduced in 0.1.285 and still present in 0.1.290: it can fail
worker creation or produce a checkout that Taskfleet cannot merge.

## Worker compatibility

[Taskfleet 0.32.0 spawn](https://github.com/Open-Habitat/taskfleet/blob/v0.32.0/crates/taskfleet/src/run/spawn.rs#L1157-L1218)
uses background `add` and reads `path` from stdout. Even a headless Taskfleet
run uses a detached tmux session, not workmux's `add --headless`. On linux-amd64
I compared the two release binaries in separate disposable homes, tmux servers
and Git repositories with one commit on `main`, a dummy agent, a prompt path
containing a space and no jj on PATH:

```sh
workmux add worker -b -P "$prompt" -a cat --parent-session test --base main --no-hooks
workmux path worker
git config branch.worker.workmux-base
```

Both produced a window, an existing checkout path and `main`. Repeating in
fresh repositories with `.jj/repo/store/git_target` containing `../../../.git`,
0.1.278 still succeeded; 0.1.290 stopped at `add` with `jj is not installed or not on PATH`.
This isolates the detection trigger, not a real jj session or a full worker run.

[Detection](https://github.com/raine/workmux/blob/v0.1.290/src/jj.rs#L1-L54)
checks the [main checkout](https://github.com/raine/workmux/blob/v0.1.290/src/workflow/context.rs#L123-L134),
including from linked trees. Installing jj is not a fix: with colocated jj ≥0.46,
[creation](https://github.com/raine/workmux/blob/v0.1.290/src/workflow/create.rs#L849-L915)
uses bookmarks and detached HEAD. [Taskfleet merge](https://github.com/Open-Habitat/taskfleet/blob/v0.32.0/crates/taskfleet/src/run/merge.rs#L1885-L1896)
requires the recorded branch at that checkout. Preserve this protection. Prefer
an explicit Git-only mode upstream; otherwise preflight in Taskfleet, not just
the browser, since agents also start workers directly.

Other compatibility changes in the [12 releases](https://github.com/raine/workmux/blob/v0.1.290/CHANGELOG.md)
and [132-commit comparison](https://github.com/raine/workmux/compare/v0.1.278...v0.1.290):
PR details moved to stderr, `add -w` tightened base and patch combinations,
bare-repository project naming and detached checkout removal changed, and
`send` is stricter about targets. None changes the plain spawn above. 0.1.288
hardens prompt paths and sandbox execution. From 0.1.289 personal project
settings can affect hooks and layouts across linked trees; test those too.

## Distribution and trust

At 2026-12-22 00:16 UTC the [latest stable release](https://github.com/raine/workmux/releases/tag/v0.1.290)
was about two hours old (published December 21 at 22:08 UTC). The
[release records](https://api.github.com/repos/raine/workmux/releases?per_page=15)
show the same publisher throughout; [Cargo metadata](https://github.com/raine/workmux/blob/v0.1.290/Cargo.toml)
keeps the repository and authorship. The release note signals reduced daily
use by the maintainer and fewer expected features, not a handover. The
[registry index](https://index.crates.io/wo/rk/workmux) lists 0.1.290 unyanked.

Core installs the GitHub binary, not a source crate or npm package. No Node
engine, npm signature, npm provenance, native addon or install script applies;
Node 22.24.0 is independent. [Git and tmux](https://github.com/raine/workmux/blob/v0.1.290/README.md#requirements)
remain the normal prerequisites. The [release workflow](https://github.com/raine/workmux/blob/v0.1.290/.github/workflows/release.yml)
still builds locked musl targets; the publishing change adds the author note.
The release is mutable, the [commit](https://api.github.com/repos/raine/workmux/commits/ed6f3ac961a3ffb132f547fbc3e72603a8322250)
unsigned and both GitHub digest attestation lookups returned 404. Checksums
prove consistency, not independent build provenance.

I matched both candidate downloads to the release API digests and `.sha256`
sidecars. Each contains only `workmux`, a static ELF of the expected architecture.
Sizes in bytes are upstream assets, not recompressed core sizes; arm64 was
inspected, not executed. Baseline: [0.1.278 assets](https://api.github.com/repos/raine/workmux/releases/tags/v0.1.278).

| Target | tar.gz 278 → 290 | 290 ELF | 290 archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 | 7,352,247 → 7,860,130 | 18,927,280 | `c6fc3a99ec8993674efb472c3cc7bb36d5da6ab768de0d91a838800100110a4d` |
| linux-arm64 | 6,688,447 → 7,161,948 | 15,612,928 | `7d719fd259c5e711ea91ac28b9827621aa9ba4bbbe9392542cfa639fd9b2ec90` |

[MIT LICENSE](https://github.com/raine/workmux/blob/v0.1.290/LICENSE) is byte-identical
(`7a87de55d7cb84a5f017db6da9a58e4a7bba563253e9a821a384bb2900fccdf3`).
[Cargo.lock](https://github.com/raine/workmux/blob/v0.1.290/Cargo.lock)
(`adc9e31f2de763fc38d9eff695fe63d761a62fcc1d20b326a4db9fef14209763`)
retains all 356 registry dependencies and the MIT crossterm Git revision.
The only new direct dependency is KDL for [Zellij layouts](https://github.com/raine/workmux/blob/v0.1.290/src/command/sidebar/zellij_panes.rs).
I checked all six added archive hashes against the lock and crates.io index
(none yanked) and read the packaged manifests: kdl 6.7.1 and 4.7.1, miette
7.6.0 and 5.10.0 and miette-derive 5.10.0 are Apache-2.0; unicode-width 0.1.14
is MIT OR Apache-2.0. All fit `scripts/rust-tools-runtime.py`; no unexplained
additions or licence exception.

## Product paths and checks before raising the pin

- At `da6888788`, `internal/daemon/agent_path_linux.go` appends core's
  `runtime/agent-bin` after personal tools. Worker creation, rollback and
  cleanup depend on workmux through Taskfleet. `internal/daemon/process_taskfleet_linux.go`
  and `spinoffs_linux.go` surface worker state and retained checkouts.
  `worktree_places_linux.go` uses Git directly; `workspace_git_compare_linux.go`
  reads the shared `branch.<name>.workmux-base` for comparisons.
- Per `runtime/core/AGENTS.md`, run `python3 scripts/rust-tool-lock.py workmux raine/workmux v0.1.290 workmux-linux-amd64.tar.gz workmux-linux-arm64.tar.gz workmux`.
  Replace only the workmux entry in `runtime/core/artifact-lock.json` (commit,
  both targets, LICENSE, Cargo.lock, 362 registry and one Git licence records).
  Update `CoreAgentTools` in `internal/host/release_closure_linux.go` and the
  positive fixture in `release_closure_linux_test.go`. No workmux source patch,
  npm/package-lock, browser lock, optional profile or Go notice edit. The core
  build regenerates crate notices, component and file records.
- Follow `TESTING.md` and `docs/operations.md` (Build and verify runtime archives):
  run `python3 scripts/test-profile-runtime-build.py`, host `TestReleaseClosureCoreAgentTools`
  and `TestReleaseCoreAgentToolsObserved`. On each native target run
  `scripts/build-core-runtime.sh --target TARGET NEW_ABSOLUTE_DIRECTORY` and
  `OH_CORE_ARTIFACT_DIR=OUTPUT go test ./internal/host -run TestReleaseClosureBuiltCore`;
  verify a fresh manifest with matching integrations via `runtime-release manifest`.
  The builder checks digests, crate membership, licences and executable versions.
- Exercise `TestWorkerModelPinnedTaskfleet` with `OH_TASKFLEET_TEST_BIN_DIR`
  pointing at built `payload/runtime/agent-bin`. In isolated homes with the
  bundled guard first and no personal workmux, test headless create → merge
  and create → cancel, including cleanup. Repeat from linked Git and colocated
  jj repositories with and without jj: require branch identity through merge
  or early refusal leaving no worker, branch, window or checkout. These are
  acceptance steps, not results of the archive inspection.

## Separate proposals, not bump work

The [changelog](https://github.com/raine/workmux/blob/v0.1.290/CHANGELOG.md)
adds headless PR checkout and GitLab MR status. A review-worker action would
need Taskfleet to accept and validate a forge/ref, record the resolved commit
and define fork and cleanup rules. Do not parse dashboard text. Pi 1.10.0
(matches `runtime/core/package.json`) can now report waiting during extension
dialogs via updated workmux hooks. If adopting this, package and test the hook
without running `setup` in user homes; keep Taskfleet authoritative for worker
status and prove no dispatch answers a permission dialog. Rex, Zellij focus
improvements and dashboard bulk removal do not replace tmux or Taskfleet's
per-run cleanup. Full jj support would need bookmark-aware ownership, merge
and cleanup across both products, not just another executable.
