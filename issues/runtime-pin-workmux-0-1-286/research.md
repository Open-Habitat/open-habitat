Verdict: safe-to-bump

# workmux 0.1.278 → 0.1.286

Assessed 2026-12-02. This is a mechanical **runtime binary/metadata update**, not an npm update or an adoption of the new backends. No required adaptation was found in the pinned Taskfleet caller or Habitat's Git-based integration. Qualification still requires regenerated licence records, fresh core archives and the focused checks below; this report is not two-architecture release acceptance.

## 1. Installability and upstream changes

### Release identity and compatibility

GitHub's release API identified `v0.1.286` as the latest stable release, published **2026-12-01T21:48:23Z**, at commit `26da71d3c6680a8cc7b0101ad8fd52117f9c7ea5`: a previous-day release with little soak time. It was neither draft nor prerelease; the release API reported `immutable: false`. The crates.io sparse index lists 0.1.286 as **not yanked**, with crate checksum `e4fb154559bd6718a1f315cb07cc7b2e247d179c61405a1249bf2e625d8820f0`. The crates.io REST request was refused (HTTP 403); the sparse index supplied registry evidence instead. Sources: [release API](https://api.github.com/repos/raine/workmux/releases/tags/v0.1.286), [latest API](https://api.github.com/repos/raine/workmux/releases/latest), [registry index](https://index.crates.io/wo/rk/workmux).

The complete tag comparison contains substantially more than the final Rex performance fix. Relevant changes and compatibility qualifications:

- 0.1.279 adds `send --wait`, pane targeting and `open --background`. `send` now refuses ambiguous worktrees and agents waiting on dialogs rather than guessing/typing blindly.
- 0.1.280–282 fix bare-repository discovery, slow state registration and detached-worktree removal; add Copilot integration and experimental Zellij sidebars. Zellij 0.44.1+ and Copilot 1.0.18+ are requirements of those optional integrations, not new core prerequisites.
- 0.1.283 adds experimental Rex and headless PR checkout, fixes nested-worktree agent ownership, Pi abort status and sidebar startup races. **PR detail lines move from stdout to stderr in all modes**. Quiet is a sidebar presentation state, not a new successful worker outcome.
- 0.1.284 changes `add -w` to transfer edits before launching hooks/agents, preserve staged versus unstaged versions and keep a backup. It rejects combinations such as `--with-changes --base` or `--pr`; patch selection leaves skipped hunks behind. It also repairs sandbox listeners after descriptor exhaustion and avoids headless Pi sessions changing the parent pane's status.
- 0.1.285 adds colocated jj support, opt-in desktop notifications, agent-aware `send --skill`, and `skill show`; fixes remote-pane registration races and dashboard selection. jj is automatically detected for jj repositories, requires jj 0.46+, and has different bookmark/merge semantics and unsupported operations. This is **not** a promise that Habitat supports jj.
- 0.1.286 reuses Rex snapshots to reduce subprocess overhead. Shared multiplexer interfaces change internally; no new required executable or Git/tmux caller argument was found.

Sources: [tagged changelog](https://github.com/raine/workmux/blob/v0.1.286/CHANGELOG.md), [complete comparison](https://github.com/raine/workmux/compare/v0.1.278...v0.1.286), especially `src/command/add.rs`, `src/workflow/create.rs`, `src/workflow/remove.rs`, `src/workflow/agent_resolve.rs`, `src/multiplexer/mod.rs` and `src/jj.rs`.

The pinned Taskfleet 0.21.0 uses `workmux add BRANCH -b -P FILE -a LAUNCHER`, optionally `--parent-session`, `--base`, `-l`, `--no-hooks`; then `workmux path BRANCH`, with `remove --force BRANCH` for cleanup. It does not depend on the changed PR chatter, `send` selection, or `add -w` combinations. Those Git/tmux operands remain present. Sources: [pinned Taskfleet spawn](https://github.com/Open-Habitat/taskfleet/blob/v0.21.0/crates/taskfleet/src/run/spawn.rs), [create cleanup](https://github.com/Open-Habitat/taskfleet/blob/v0.21.0/crates/taskfleet/src/run/create.rs).

### Engines, licences and supply chain

Workmux is a prebuilt Rust executable, not an npm package. There is **no Node engine constraint, npm lifecycle script, npm native addon, npm signature or npm provenance attestation to verify for this pin**. Habitat's actual Node pin is 22.23.5 in `runtime/core/artifact-lock.json`; it need not change. Upstream remains Rust edition 2024, with no `rust-version` declared in the manifest/index; its release builds use the stable toolchain and `--locked`. Habitat does not compile workmux. Git/tmux remain external native tools supplied through the Ubuntu requirements. Sources: [Cargo.toml](https://github.com/raine/workmux/blob/v0.1.286/Cargo.toml), [release workflow](https://github.com/raine/workmux/blob/v0.1.286/.github/workflows/release.yml), `runtime/core/artifact-lock.json`, `scripts/rust-tools-runtime.py`.

The root MIT licence is byte-identical across the two tags (SHA-256 `7a87de55d7cb84a5f017db6da9a58e4a7bba563253e9a821a384bb2900fccdf3`). Cargo.lock adds exactly six registry package/version pairs; existing dependency versions/checksums are unchanged:

| Added package | SPDX declaration in downloaded crate |
| --- | --- |
| kdl 6.7.1 and 4.7.1 | Apache-2.0 |
| miette 7.6.0 and 5.10.0 | Apache-2.0 |
| miette-derive 5.10.0 | Apache-2.0 |
| unicode-width 0.1.14 | MIT OR Apache-2.0 |

The direct addition is `kdl` with v1 support, used by `src/command/sidebar/zellij_panes.rs` to parse Zellij layouts; the other additions are its dependency closure. All six downloaded crate archives matched Cargo.lock checksums, and their own Cargo.toml declarations fit the existing product allowlist. No new Git dependency was introduced. This is an explained parser dependency, not an unrelated runtime downloader. Full regenerated records must still retain every crate's notices, not just these six. Sources: [Cargo.lock diff](https://github.com/raine/workmux/compare/v0.1.278...v0.1.286), [crate archive service](https://static.crates.io/crates/kdl/kdl-6.7.1.crate), corresponding `NAME-VERSION.crate` archives for the table, `scripts/rust-tools-runtime.py` (`ALLOWED`, `add_tool`, `notices`).

The repository identity, package repository/licence metadata and GitHub release author login are unchanged between the two releases. No release-workflow change appears in the tag diff. The workflow publishes tarballs and SHA-256 files; it has no attestation-producing step, and no attestation asset was listed. Both downloaded Linux archives matched their published checksum files **and** GitHub asset digests. These are integrity checks, not independent publisher authentication or a reproducible-build proof. Mutable action tags, the stable Rust channel, a release token and a mutable GitHub release remain existing supply-chain limitations. Account ownership history and binary/source reproducibility were not independently established. Habitat's installer consumes the locked binary directly; it does not run upstream's shell installer or `workmux setup`. Sources: [old release API](https://api.github.com/repos/raine/workmux/releases/tags/v0.1.278), release API/workflow above, `scripts/rust-tool-lock.py`, `scripts/rust-tools-runtime.py`.

### Both archive targets

The release workflow still builds static musl Linux binaries. Downloaded files were inspected with `file`: x86-64 static PIE and aarch64 static ELF, respectively. Neither introduces a glibc/Node ABI dependency.

| Target | 0.1.278 compressed bytes | 0.1.286 compressed bytes | Candidate executable bytes |
| --- | ---: | ---: | ---: |
| linux-amd64 | 7,352,247 | 7,819,016 | 18,836,912 |
| linux-arm64 | 6,688,447 | 7,132,923 | 15,567,744 |

Candidate archive SHA-256s:

```text
linux-amd64 6a71b06c65b90069eaaac55927ab9f65f3709bf339cfe05a9df60ee3a476940f
linux-arm64 cfb38acc1e4c9f419008a0ddf66133c53e655e57caac10d54e244492f81b17e5
```

Each archive contains the `workmux` binary. These are upstream download sizes, **not** the final core archive delta, which also includes licence records and recompression. Sources: release APIs and downloaded `workmux-linux-{amd64,arm64}.tar.gz`/`.sha256` assets above.

## 2. Bump work and proof required

Only the report changes in this research run. A subsequent mechanical bump should:

1. Generate a complete replacement workmux entry with `scripts/rust-tool-lock.py workmux raine/workmux v0.1.286 workmux-linux-amd64.tar.gz workmux-linux-arm64.tar.gz workmux`. Replace only that entry in `runtime/core/artifact-lock.json`: version, resolved commit, both target URLs/digests, LICENSE/Cargo.lock source URLs/digests and complete crate/licence records. The unchanged licence bytes still get the new commit URL.
2. Change workmux's accepted version in `internal/host/release_closure_linux.go` (`CoreAgentTools`) and the explicit fixture version in `internal/host/release_closure_linux_test.go`. Review other exact-version occurrences rather than replacing deliberately invalid test values.
3. Build fresh core archives on **each native target**. The builder regenerates retained `licenses/workmux/` notices, component/file records and archive digests. Regenerate release manifests against those archives; never reuse an old core archive with a new pin.
4. Leave `runtime/core/package.json`, its npm lock, web/package-lock, browser-lock, Node, Ubuntu requirements and Taskfleet pin unchanged. Taskfleet's bundled skill records are emitted again by the unchanged Taskfleet binary. Workmux's bundled status extensions/skills are not installed into personal settings by this build.
5. Carry no workmux source patch: none exists in this build. `runtime/core/bridge-patch.json` patches the unrelated Claude bridge and remains untouched.

Sources: `runtime/core/AGENTS.md`, `scripts/rust-tool-lock.py`, `scripts/rust-tools-runtime.py`, `scripts/core-runtime-build.py`, `internal/host/release_closure_linux.go`, `TESTING.md`, `docs/operations.md` (“Build and verify runtime archives”).

Focused proof for the bump:

- `python3 scripts/test-profile-runtime-build.py`: target-lock agreement, Rust closure membership and licence refusals.
- Host tests through `scripts/test-focused.sh --area go --go-package ./internal/host`; in particular `TestReleaseClosureCoreAgentTools`, `TestReleaseCoreAgentToolsObserved` and the executable-architecture cases.
- `scripts/build-core-runtime.sh --target TARGET NEW_OUTPUT` for both targets; `OH_CORE_ARTIFACT_DIR=NEW_OUTPUT go test ./internal/host -run TestReleaseClosureBuiltCore` with the documented test prerequisites. These prove actual pinned bytes/records, not merely synthetic lock fixtures.
- A disposable native pinned-Taskfleet create/cancel using the built runtime and an isolated HOME/repository/tmux server: prove add/path/remove, launcher startup and Taskfleet skill discovery. Taskfleet's `--headless` is not the same as testing only workmux's mux-free `--headless` mode.
- If worker integration code changes unexpectedly, run the focused daemon worker/terminal tests too; do not expand this bump into a UI change.

## 3. Product features touched

- **Agent delegation and Workers:** `runtime/core/taskfleet-skills.mjs`, the launcher assembled by `scripts/core-runtime-build.py`, `internal/daemon/spinoffs_linux.go`, `spinoff_work_linux.go`, `spinoff_activity_linux.go`, and `web/src/app/spinoffs.ts`/`spinoffWork.ts`. Workmux supplies Taskfleet's worktree/window lifecycle; the browser reads Taskfleet state, not workmux sidebar status. Quiet and desktop notifications therefore do not change the Workers contract.
- **Worker terminal access:** `internal/daemon/terminal_linux.go` discovers Taskfleet tmux sockets/windows/panes. Experimental Rex/Zellij support upstream does not replace that tmux integration.
- **Workspace comparison and worktree locations:** `internal/daemon/workspace_git_compare_linux.go` reads `branch.<name>.workmux-base`; `internal/daemon/worktree_places_linux.go` writes the same Git metadata itself. Candidate Git-mode provisioning still writes it; the isolated smoke check confirmed `main` as the base.
- **Installation/upgrade validation:** `internal/host/release_closure_linux.go` and the runtime builders enforce the pinned executable and redistributed licence closure.

Sources are the named product files and the pinned Taskfleet spawn/create sources above. There is no direct product parsing of workmux PR stdout to migrate.

## 4. New capabilities — proposals, not bump scope

| Upstream capability | What Habitat would need before advertising it |
| --- | --- |
| Headless PR checkout, including forks | An explicit PR-to-worker workflow, forge authentication/error handling and tests for fork refs/base selection; keep Taskfleet as run owner rather than creating untracked workers. |
| Colocated jj workspaces | A separate compatibility decision covering detached HEAD/bookmarks, comparison, merge/cleanup and Taskfleet assumptions; declare/qualify jj 0.46+ if supported. Do not equate Git discovery with full jj acceptance. |
| `send --skill`, `skill show` | Assess use in agent instructions while preserving Taskfleet's lifecycle/approval authority and the product's skill precedence. Native skill syntax is not permission to bypass run ownership. |
| Rex/Zellij sidebars and new agent integrations | Native prerequisites, lifecycle/terminal adapters and qualification of user isolation before replacing or extending the existing tmux/Pi path. |
| Status desktop notifications | A browser-aware notification design if desired. A notification emitted on a headless runtime host does not reach the user's browser automatically. Keep opt-in and separate from worker outcome state. |

Source: tagged changelog and linked upstream guides; product integration boundaries named above. These capabilities are optional follow-ups, not prerequisites for the Git/tmux binary bump.

## 5. Evidence and limits

Performed: fetched both upstream tags and reviewed the full changed-file inventory plus release notes, manifest/lock/workflow and relevant creation/removal/integration diffs; checked both release asset sets and registry index; downloaded and checksum-verified both candidate Linux archives and all six new crate archives; compared root licence bytes; inspected executable architecture and size.

Native **arm64** `workmux --version` returned `workmux 0.1.286`. In an isolated synthetic HOME and Git repository, `add test-worker --headless --json --no-hooks --no-file-ops --base main`, `path`, reading `branch.test-worker.workmux-base`, and `remove test-worker --force` passed. The JSON receipt retained schema version 1. An amd64 execution attempt on the arm64 test host correctly failed with exec-format error; amd64 execution is **not verified** here.

Not performed: full core builds, native amd64 execution, a pinned-Taskfleet launcher/tmux journey, mapped-user/browser acceptance, upstream's complete test suite or reproducible-build/attestation verification. Those limits do not establish a regression; the required bump checks above remain the release evidence boundary.

Report-only validation: `git diff --check` and `python3 scripts/validate-project-view.py`.
