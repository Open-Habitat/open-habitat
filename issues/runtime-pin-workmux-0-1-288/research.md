Verdict: needs-work

Both Linux binaries are installable. Do not automate this bump: 0.1.285
introduced automatic Jujutsu (jj) selection, and 0.1.288 still changes how
Taskfleet workers start in colocated repositories. Keep the Git branch
contract: seek an explicit Git mode for worker creation, or decide to refuse
these runs before provisioning and explain why. Installing jj alone does not
establish that worker commits reach the branch Taskfleet merges.

## Worker compatibility

I tested both published amd64 binaries with separate disposable Git repositories,
a `main` commit, isolated tmux servers, a dummy agent and no jj on PATH. I ran
`workmux add trial -b -P <prompt-file> -a <agent> --base main --no-hooks`,
matching [Taskfleet 0.28.0 materialize](https://github.com/Open-Habitat/taskfleet/blob/v0.28.0/crates/taskfleet/src/run/spawn.rs#L896-L956).
Both created a Git checkout and window with `branch.trial.workmux-base=main`.
With a synthetic `.jj/repo/store/git_target` containing `../../../.git`,
0.1.278 still succeeded; 0.1.288 reported `jj is not installed or not on PATH`
and `git worktree list` showed only the original checkout. This isolates the
detection change, not a full jj workspace or an end-to-end worker run.

[Context loading](https://github.com/raine/workmux/blob/v0.1.288/src/workflow/context.rs#L133)
calls [jj detection](https://github.com/raine/workmux/blob/v0.1.288/src/jj.rs#L30)
regardless of background mode. It requires a colocated store and jj ≥0.46.
With jj available, [creation](https://github.com/raine/workmux/blob/v0.1.288/src/workflow/create.rs#L836-L861)
uses a workspace and bookmark initially pointing at the parent of the
working-copy commit. That is not equivalent to checking out a named Git
branch for [Taskfleet's Git merge](https://github.com/Open-Habitat/taskfleet/blob/v0.28.0/crates/taskfleet/src/run/merge.rs).

The [changelog](https://github.com/raine/workmux/blob/v0.1.288/CHANGELOG.md)
and [112-commit comparison](https://github.com/raine/workmux/compare/v0.1.278...v0.1.288)
also show stricter `send` targeting and `add -w` combinations, changed hook
ordering for moved edits, PR details on stderr, corrected bare-repository
project paths and broader `remove --keep-branch` support. Spawn asks `path`
for the checkout and uses `close` on rollback, not those transfer or removal
modes. [0.1.288 itself](https://github.com/raine/workmux/compare/v0.1.287...v0.1.288)
quotes prompt paths and sanitizes prompt filenames (relevant to `-P`) and
passes host UID:GID to sandbox `shell --exec`; it does not change jj selection.

## Distribution and licences

[GitHub releases](https://api.github.com/repos/raine/workmux/releases?per_page=12)
listed 0.1.288 as latest stable, published 2026-12-14 22:01 UTC, about an hour
old at review. Same publisher across the range, no repository or manifest
author change. The [crates.io index](https://index.crates.io/wo/rk/workmux)
listed it latest and not yanked. The [workflow](https://github.com/raine/workmux/blob/v0.1.288/.github/workflows/release.yml)
builds locked musl targets. GitHub reported a mutable release and unverified
tip commit; no signed build provenance established. Checksums prove byte
agreement, not independent publisher identity. This is not an npm install:
no npm signatures, npm provenance, lifecycle scripts, native addons, Node
engine or ABI dependency. Node 22.23.5 stays pinned. No host Rust compiler
or new ordinary Git/tmux prerequisite is needed.

I downloaded both [old](https://github.com/raine/workmux/releases/tag/v0.1.278)
and [new](https://github.com/raine/workmux/releases/tag/v0.1.288) Linux archives,
checked the sidecars, old lock and new GitHub asset digests, and inspected
the sole `workmux` member (static ELF of the expected architecture). Bytes
below are per download and executable, not the recompressed core size.

| Target | tar.gz old → new | ELF old → new | New archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 | 7,352,247 → 7,840,241 | 17,775,280 → 18,878,000 | `d28596df61c47156c9d0c3a4aff24a0ae6da47e3865be6ba708435ab844b67a2` |
| linux-arm64 | 6,688,447 → 7,151,288 | 14,706,816 → 15,600,640 | `0164e29f628387f879218a4c0ba4d43d5006baee7e5bf627d04e6cf3f98e6eb7` |

[MIT LICENSE](https://github.com/raine/workmux/blob/v0.1.288/LICENSE) bytes
match `runtime/core/artifact-lock.json`. [Cargo.lock](https://github.com/raine/workmux/blob/v0.1.288/Cargo.lock)
retains all 356 registry hashes and the MIT crossterm Git revision. The sole
new [direct dependency](https://github.com/raine/workmux/blob/v0.1.288/Cargo.toml)
is kdl with v1 support for [Zellij layouts](https://github.com/raine/workmux/blob/v0.1.288/src/command/sidebar/zellij_panes.rs).
I checked the six new crates.io archives against Cargo checksums and read
the packaged manifests: kdl 4.7.1/6.7.1, miette 5.10.0/7.6.0 and miette-derive
5.10.0 declare Apache-2.0; unicode-width 0.1.14 declares MIT OR Apache-2.0.
All pass `scripts/rust-tools-runtime.py` policy; none has a root build.rs.

## Product paths and checks before raising the pin

`internal/daemon/agent_path_linux.go` appends the bundled tools after personal
tools. Worker creation is affected; `internal/daemon/taskfleet_list_linux.go`
reads Taskfleet runs for Workers, not workmux pane status. The separate
`internal/daemon/worktree_places_linux.go` creates Git worktrees directly and
writes the base key read by `internal/daemon/workspace_git_compare_linux.go`.

1. Per `runtime/core/AGENTS.md`, regenerate only the workmux tool entry in
   `runtime/core/artifact-lock.json` with `python3 scripts/rust-tool-lock.py workmux raine/workmux v0.1.288 workmux-linux-amd64.tar.gz workmux-linux-arm64.tar.gz workmux`.
   Check commit `093666d9b658a82c9674b723c01410e084d617a6`, both downloads,
   commit-specific LICENSE and Cargo.lock URLs and hashes (new Cargo.lock SHA-256
   `98b5d7fba2beaf3516b6c8e3bdc8d4a7c62106d47d6037ab0eb1ebae0d5fb8a3`),
   362 registry records and the Git licence record. Update `CoreAgentTools` and
   the positive fixture in `internal/host/release_closure_linux{,_test}.go`.
   Packaging needs no workmux patch, bridge patch change, npm/package-lock,
   browser lock, Ubuntu requirement, Taskfleet or optional profile update.
2. Follow `TESTING.md`: run `python3 scripts/test-profile-runtime-build.py`
   and the focused host suite including `TestReleaseClosureCoreAgentTools` and
   `TestReleaseCoreAgentToolsObserved`. On each native architecture run
   `scripts/build-core-runtime.sh --target <target> <new-absolute-directory>`
   to verify versions and licence closure and rebuild notices, skills, component
   and file records and core archive. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`.
   Verify the manifest with matching integrations and platform as in
   `docs/operations.md`, “Build and verify runtime archives”.
3. Run `OH_TASKFLEET_TEST_BIN_DIR=<output>/payload/runtime/agent-bin ./scripts/test-focused.sh --area go --go-package ./internal/daemon` and exercise bundled
   Taskfleet create, merge and cancel without personal overrides. Include prompt
   paths with spaces, ordinary Git and real colocated repositories with and
   without jj. Require the right branch, landed commit and cleanup or explicit
   refusal before mutation. These are future checks; no full core builds or
   arm64 execution were performed here.

## Separate proposals

The [release notes](https://github.com/raine/workmux/blob/v0.1.288/CHANGELOG.md)
add background open and headless PR checkout (a PR worker action needs fork
trust and explicit base selection), pane-targeted `send --wait` and `--skill`
(require ownership, refusal and timeout handling), Copilot and experimental
Rex support (need launcher and lifecycle integration), and desktop alerts
(browser alerts would need permission and worker events). Native [jj support](https://github.com/raine/workmux/blob/v0.1.288/docs/src/content/docs/guide/jj.md)
would need workspace and bookmark handling across discovery, comparison,
merge and cleanup. None of these features belongs in the bump.
