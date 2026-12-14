Verdict: needs-work

Both Linux binaries check out. The blocker is worker creation: since 0.1.285,
workmux automatically switches some Git repositories to Jujutsu (jj). Decide
how to preserve Taskfleet's Git checkout contract before enabling this pin.
I recommend keeping workers on Git and requiring an explicit Git mode or a
clear preflight refusal for affected repositories, not installing jj by default.

## Compatibility and installation

In disposable Git repositories with a `main` commit, I placed a synthetic
`.jj/repo/store/git_target` containing `../../../.git` and left jj off PATH.
On amd64, `workmux add trial --headless --base main --no-hooks` created a
registered Git worktree with 0.1.278. With 0.1.287 it reported missing jj
and created none. Removing the marker restored creation; `workmux path trial`
resolved the checkout and `branch.trial.workmux-base` was `main`. This tests
repository detection, not a real jj workspace or a complete worker run.

The [context loader](https://github.com/raine/workmux/blob/v0.1.287/src/workflow/context.rs)
calls [detection](https://github.com/raine/workmux/blob/v0.1.287/src/jj.rs)
without a headless-only condition. A non-colocated store or jj below 0.46
also fails. With supported jj, [creation](https://github.com/raine/workmux/blob/v0.1.287/src/workflow/create.rs)
creates a workspace and bookmark starting at the base, not the usual Git
branch checkout. Installing jj alone therefore does not prove that worker
commits will land on the branch Taskfleet merges.

Other [changes since 0.1.278](https://github.com/raine/workmux/blob/v0.1.287/CHANGELOG.md):
`send` refuses waiting or ambiguous agents, PR details move to stderr,
`add -w` restricts base/PR and patch combinations and transfers edits before
hooks, bare repository project names can change paths, and `remove --keep-branch`
now permits a main-branch worktree. Taskfleet asks for the path rather than
predicting it and does not use these send, transfer or removal modes for spawn.

### Distribution and trust

The [release feed](https://api.github.com/repos/raine/workmux/releases?per_page=12)
showed 0.1.287 as latest stable, published 2026-12-13 22:39 UTC (about two
hours old at review on December 14), same release publisher across the range.
The [registry index](https://index.crates.io/wo/rk/workmux) also listed it
latest and not yanked. No repository or author-field change in the
[109-commit comparison](https://github.com/raine/workmux/compare/v0.1.278...v0.1.287).
GitHub did not mark the tip commit verified. The [release workflow](https://github.com/raine/workmux/blob/v0.1.287/.github/workflows/release.yml)
builds locked musl binaries and publishes checksums; no signed build provenance
was established. Matching hashes verify bytes, not independent authorship.
No npm package, registry signature, npm attestation, install script, Node ABI
or native addon is involved. Node 22.23.5 stays unchanged; no Rust toolchain
is needed on the installed host. Ordinary Git/tmux use requires no new tool.

Both [release downloads](https://github.com/raine/workmux/releases/tag/v0.1.287)
matched their `.sha256` files and GitHub asset digests. Each archive contains
the expected static ELF member `workmux` without dynamic library requirements.
Sizes are bytes, not estimates of the recompressed core archive.

| Target | 0.1.278 → 0.1.287 tar.gz | New ELF | New archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 | 7,352,247 → 7,837,902 | 18,873,904 | `75905df5cbf22213d61550fc1802dec7f836c5c04fea2db5a7e2d5a8851e4ba2` |
| linux-arm64 | 6,688,447 → 7,151,823 | 15,604,736 | `45d8a1449e3c5dfda35c0dc6bf2df2868697769b85343b9dcb2ce7fbb39b60b7` |

[MIT licence](https://github.com/raine/workmux/blob/v0.1.287/LICENSE) bytes
are unchanged. Comparing [Cargo.lock](https://github.com/raine/workmux/blob/v0.1.287/Cargo.lock)
with `runtime/core/artifact-lock.json`, all 356 registry entries retain their
checksums and the MIT crossterm Git revision is unchanged. The only new direct
dependency is [kdl with v1 support](https://github.com/raine/workmux/blob/v0.1.287/Cargo.toml)
for [Zellij layouts](https://github.com/raine/workmux/blob/v0.1.287/src/command/sidebar/zellij_panes.rs).
I checked the six new crates.io archives against their locked hashes and read
their packaged manifests: kdl 4.7.1/6.7.1, miette 5.10.0/7.6.0 and miette-derive
5.10.0 are Apache-2.0; unicode-width 0.1.14 is MIT OR Apache-2.0. All pass
`scripts/rust-tools-runtime.py` policy; none has a root build.rs. Total: 362
registry crates. The runtime builder inventories these crates without compiling them.

## Product paths and bump checks

`internal/daemon/agent_path_linux.go` appends `runtime/agent-bin` after personal
tools. Workers depend on [Taskfleet 0.28.0 spawn](https://github.com/Open-Habitat/taskfleet/blob/v0.28.0/crates/taskfleet/src/run/spawn.rs)
(`add -b`, `path`, rollback `close`) and [Git merge](https://github.com/Open-Habitat/taskfleet/blob/v0.28.0/crates/taskfleet/src/run/merge.rs).
`internal/daemon/taskfleet_list_linux.go` reports Taskfleet runs, not workmux
sidebar status. `internal/daemon/worktree_places_linux.go` creates Git worktrees
itself and writes the same base key that `workspace_git_compare_linux.go`
reads for comparisons. This pin does not replace those operations.

After settling the worker boundary:

1. Replace only the workmux entry in `runtime/core/artifact-lock.json` with
   the output of `python3 scripts/rust-tool-lock.py workmux raine/workmux v0.1.287 workmux-linux-amd64.tar.gz workmux-linux-arm64.tar.gz workmux`.
   Check commit `59eaa0aa28823ef9b555ed15d1c7635506688ac3`, both targets,
   LICENSE and Cargo.lock URLs and hashes (new lock SHA-256
   `fc42feff985ca39defcd1a598ae1a87a6903a4e4646a663190e257502d5d2176`),
   registry and Git licence records. Raise `CoreAgentTools` and the positive
   fixture in `internal/host/release_closure_linux{,_test}.go`. No workmux
   source patch, bridge patch change, npm/package-lock, browser, Ubuntu,
   optional profile or Taskfleet pin change is needed for packaging.
2. Follow `TESTING.md`: run `python3 scripts/test-profile-runtime-build.py`,
   focused Go host and daemon suites including `TestReleaseClosureCoreAgentTools`
   and `TestReleaseCoreAgentToolsObserved`. On each native target run
   `scripts/build-core-runtime.sh --target <target> <new-absolute-directory>`
   to verify versions, regenerate notices, skills, component/file records and
   core archive. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`;
   regenerate and verify the matching manifest per `docs/operations.md`,
   “Build and verify runtime archives”.
3. Exercise bundled Taskfleet create, merge and cancel in isolated Git/tmux
   fixtures without personal overrides. Include a colocated repo with and
   without jj; require either correct branch identity, landed commit and clean
   teardown or refusal before mutation. Run the daemon suite with
   `OH_TASKFLEET_TEST_BIN_DIR` pointing at the built agent-bin. These are
   follow-up checks; neither native core build nor arm64 execution was run.

## Separate opportunities

The [changelog](https://github.com/raine/workmux/blob/v0.1.287/CHANGELOG.md)
also adds background open, headless PR checkout, pane-targeted `send --wait`
and `--skill`, Copilot support, experimental Rex and Zellij sidebar support,
and opt-in desktop notifications. A PR worker action would need explicit fork
trust and source/merge-target selection. A pane action would need ownership
checks and timeout/refusal reporting, not a substitute for Taskfleet delivery.
Other backends need launcher and lifecycle support; browser notifications need
browser permission and worker events, not host desktop alerts. Full [jj support](https://github.com/raine/workmux/blob/v0.1.287/docs/src/content/docs/guide/jj.md)
would require workspace/bookmark-aware discovery, comparison, merge and cleanup.
None belongs in the pin change.
