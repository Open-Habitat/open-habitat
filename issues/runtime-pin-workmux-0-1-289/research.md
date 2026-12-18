Verdict: needs-work

Both Linux downloads check out, but worker creation is no longer Git-only.
Since 0.1.285, workmux automatically selects Jujutsu (jj) in some Git
checkouts. **Keep 0.1.278 until Taskfleet can preserve Git branch identity or
refuse these runs before provisioning.** Installing jj alone does not solve
this: a successful jj workspace has detached HEAD, which the pinned Taskfleet
will not merge as a checked-out worker branch.

## Compatibility and reproduction

On linux-amd64 I compared both release binaries in disposable Git repositories
with an initial `main` commit, isolated homes and tmux servers, a dummy agent,
a prompt file with a space in its path and no jj on PATH. I used the shape of
[Taskfleet 0.28.1's spawn](https://github.com/Open-Habitat/taskfleet/blob/v0.28.1/crates/taskfleet/src/run/spawn.rs#L1048-L1114):

```sh
workmux add worker -b -P "$prompt" -a cat --parent-session test --base main --no-hooks
workmux path worker
git config branch.worker.workmux-base
```

Both versions created a window and worktree, resolved the path and reported
`main` in ordinary Git. In fresh repositories with `.jj/repo/store/git_target`
containing `../../../.git`, 0.1.278 still succeeded and 0.1.289 failed at
`add` with `jj is not installed or not on PATH`. A separate `add topic --base
main --headless --no-hooks` comparison gave the same split. This tests the
detection trigger, not a real jj workspace, prompt delivery or a full worker.

[Workflow initialization](https://github.com/raine/workmux/blob/v0.1.289/src/workflow/context.rs#L123-L134)
checks the main checkout, including when invoked from a linked worktree.
[Detection](https://github.com/raine/workmux/blob/v0.1.289/src/jj.rs#L1-L53)
rejects non-colocation and requires jj ≥0.46. With supported jj,
[creation](https://github.com/raine/workmux/blob/v0.1.289/src/workflow/create.rs)
uses a workspace and bookmark; [Taskfleet merge](https://github.com/Open-Habitat/taskfleet/blob/v0.28.1/crates/taskfleet/src/run/merge.rs#L1853-L1870)
requires the recorded branch at that exact worktree. Do not weaken that check.
Prefer a Taskfleet preflight before starting a worker, not a browser-only guard:
agents can invoke Taskfleet directly.

Other changes across [all eleven releases](https://github.com/raine/workmux/blob/v0.1.289/CHANGELOG.md)
and the [121-commit diff](https://github.com/raine/workmux/compare/v0.1.278...v0.1.289):
`send` refuses ambiguous or dialog targets; PR details moved to stderr;
`add -w` restricts bases and patch combinations; bare-repository project names
and detached-worktree removal changed. These do not describe the normal spawn
above. 0.1.288 hardens prompt filename handling, shell quoting and sandbox
execution. 0.1.289 adds personal project settings keyed by main checkout,
optional dashboard window names and Zellij fixes, not a Git-only override.
[Personal settings](https://github.com/raine/workmux/blob/v0.1.289/docs/src/content/docs/guide/configuration.md#personal-project-settings)
can affect hooks and layouts across linked trees; exercise configured launches too.

## Distribution, trust and licences

At 2026-12-18 00:47 UTC the [GitHub release](https://github.com/raine/workmux/releases/tag/v0.1.289)
was the latest stable, about 2¼ hours old (published December 17 at 22:31 UTC).
The [release records](https://api.github.com/repos/raine/workmux/releases?per_page=15)
show the same publisher throughout; the repository and package authorship in
[Cargo.toml](https://github.com/raine/workmux/blob/v0.1.289/Cargo.toml) did not
change. The [crates.io index](https://index.crates.io/wo/rk/workmux) also lists
0.1.289, not yanked. That source crate is not the installed binary. No npm
engines, registry signatures, npm provenance, native Node modules or lifecycle
scripts apply. Core Node 22.24.0 is independent. Git and tmux remain the normal
worker prerequisites; the builder extracts one Rust binary, not an installer.

The [release workflow](https://github.com/raine/workmux/blob/v0.1.289/.github/workflows/release.yml)
uses locked musl builds and publishes checksums. The release is mutable, the
[commit](https://api.github.com/repos/raine/workmux/commits/9176eef43d1d60e4c351cf44bc160d0aa7b8af59)
was reported unsigned and both GitHub digest attestation queries returned 404.
No independent build provenance was verified. I matched all four downloads to
GitHub asset digests and their `.sha256` sidecars and inspected the static ELF
member `workmux`. Sizes below are bytes, not estimates of recompressed core size.

| Target | `.tar.gz` 278 → 289 | ELF 278 → 289 | 289 archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 | 7,352,247 → 7,855,182 | 17,775,280 → 18,919,088 | `dfe539f238b92a98ba882129697dd60870ae406f8f17217be39e483be6c4495e` |
| linux-arm64 | 6,688,447 → 7,169,007 | 14,706,816 → 15,629,312 | `420ffd84d644bfccc7d971285d71f0103caa415c00794ab596199a105315bdec` |

[LICENSE](https://github.com/raine/workmux/blob/v0.1.289/LICENSE) remains MIT,
byte-identical to the pin. I compared [Cargo.lock](https://github.com/raine/workmux/blob/v0.1.289/Cargo.lock)
(SHA-256 `74619a38b0aa40718e8f656c70c363086e6b71a89d0cfddc39ad1750baf8c3c5`)
with `runtime/core/artifact-lock.json` at `831240594`. All 356 registry pins
and the MIT crossterm Git revision remain. The only new direct dependency is
KDL for [Zellij layout parsing](https://github.com/raine/workmux/blob/v0.1.289/src/command/sidebar/zellij_panes.rs).
I fetched and checksum-checked all six additions against their published manifests:
kdl 6.7.1 and 4.7.1, miette 7.6.0 and 5.10.0 and miette-derive 5.10.0 are
Apache-2.0; unicode-width 0.1.14 is MIT OR Apache-2.0. The resulting 362 registry
entries plus one Git entry passed `check_crates` and the SPDX allowlist in
`scripts/rust-tools-runtime.py`. Its notice collector includes kdl 6.7.1's NOTICE.
No unexplained additions or licence exception needed.

## Product paths and eventual bump checks

- `internal/daemon/agent_path_linux.go` appends `runtime/agent-bin` for agents;
  personal binaries win. `internal/daemon/process_taskfleet_linux.go` and
  `spinoffs_linux.go` expose worker state and retained checkouts, not workmux
  dashboard data. `worktree_places_linux.go` creates Git worktrees itself;
  `workspace_git_compare_linux.go` reads the shared `branch.<name>.workmux-base`
  convention for comparisons. Neither is a replacement for Taskfleet's spawn.
- Per `runtime/core/AGENTS.md`, run `python3 scripts/rust-tool-lock.py workmux raine/workmux v0.1.289 workmux-linux-amd64.tar.gz workmux-linux-arm64.tar.gz workmux`.
  Replace only the workmux `tools` record, including commit, both target pins,
  LICENSE, Cargo.lock, registry and Git licence records. Update `CoreAgentTools`
  in `internal/host/release_closure_linux.go` and the positive fixture in
  `release_closure_linux_test.go`. No workmux patch, npm/package-lock, browser,
  Ubuntu or optional profile lock change. Leave the unrelated bridge patch and
  Taskfleet skills source alone for this pin.
- Per `TESTING.md`, run `python3 scripts/test-profile-runtime-build.py` and
  focused Go checks for `./internal/host` (including `TestReleaseClosureCoreAgentTools`
  and `TestReleaseCoreAgentToolsObserved`) and `./internal/daemon`. On **each
  native target**, run `scripts/build-core-runtime.sh --target TARGET OUT` with
  a fresh absolute output directory. This regenerates notices, component and
  file inventories and verifies actual versions. Run `OH_CORE_ARTIFACT_DIR=OUT
  go test ./internal/host -run TestReleaseClosureBuiltCore` and pair with matching
  integrations for `runtime-release manifest` per `docs/operations.md`, “Build
  and verify runtime archives”. Never reuse the previous core.
- Set `OH_TASKFLEET_TEST_BIN_DIR` to the built `payload/runtime/agent-bin` for
  `TestWorkerModelPinnedTaskfleet`. In disposable homes with no shadow binaries,
  exercise real create, path, merge and cancel/cleanup on ordinary Git and test
  the chosen refusal or branch-preserving behavior with and without jj. Require
  no orphan branch, window or workspace. These are future acceptance checks;
  this research did not execute arm64, build core or run Taskfleet end to end.

## Separate proposals, not bump scope

The [changelog](https://github.com/raine/workmux/blob/v0.1.289/CHANGELOG.md)
adds headless PR provisioning, including forks. A review-worker action would
need trusted repository selection, explicit handling of untrusted hooks and a
Taskfleet-owned cleanup and merge policy. Pane-targeted `send --wait` and
`send --skill` could support directed requests only with verified run-to-pane
ownership and delivery feedback; do not infer completion from sidebar activity.
Rex, Zellij sidebars and Copilot support do not replace the tmux and Pi contracts:
qualify session identity, launch and teardown before offering alternatives.
Full [jj support](https://github.com/raine/workmux/blob/v0.1.289/docs/src/content/docs/guide/jj.md)
would require bookmark-aware identity, comparisons, merge and workspace cleanup
in Taskfleet and Habitat, beyond the proposed preflight.
