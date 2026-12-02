Verdict: needs-work

# Taskfleet 0.21.0 → 0.23.4

Assessed 2026-12-02 at approximately 20:40 UTC against product revision
`3f0ab2adae48f16eb910af4770bd5ab6003decfa` and upstream tag commit
`e42a65673f66f01d3509dc42cc3df770e5c34e73`.

**Do not raise this pin mechanically.** The binaries and dependency graph look
suitable, but Taskfleet's new Pi trust arguments override Habitat's existing
launcher policy. A normal browser workspace with no saved Pi trust decision
would lose its project-local Pi resources in autonomous workers. Reconcile that
behavior and test the combined launcher before taking the release. This is a
product integration problem, not evidence that upstream is compromised. [U3,
U4, P2]

## 1. Installability and supply chain

### Release and compatibility

GitHub's latest-release API returned **v0.23.4**, published
**2026-12-02 08:07:21 UTC**, not draft or prerelease: approximately 12½ hours
old at assessment, with little soak time. The crates.io sparse index lists
0.23.4 as not yanked, published at 08:05:21 UTC, checksum
`d2c01ff19a03ee47e652d1d11a92cbd5da3a06b4dffedab015f230f15f613014`.
The ordinary crates.io version API returned HTTP 403; the sparse index supplied
the registry evidence instead. No later stable release was returned. [U1, U7]

This is a Rust executable, **not an npm dependency**. It introduces no Node
engine requirement, npm native addon, npm install script, or package-lock
entry. The core pins Node **22.23.5** and Pi **1.5.2**. Pi is still launched
through Habitat's existing Node/Pi wrapper. Upstream declares Rust edition
2021, with no `rust-version` in the checked manifest/index record; the release
manifest records Cargo 1.100.0 for the Linux builds. No Rust compiler is needed
on the installed product host. Git, tmux, workmux and the selected agent remain
external runtime commands; the dependency and distribution diffs introduce no
new one. [U3, U5, U6, U7, P1, P3]

The inspected diff retains envelope/state schema **1**, config **2**, help
**3**, skill **1**; the downloaded arm64 executable reports those versions.
New state fields are defaulted/optional, not a required migration. Habitat's
`taskfleetSpinoffVersion` accepts 0.23.4 and its JSON readers tolerate additional
fields. This does **not** make all behavior backward-compatible. [U3, P4]

Relevant changes across the complete interval:

- **0.21.1:** teardown can continue when final pane capture fails.
- **0.22.0:** Pi workers inherit the source checkout's saved trust decision;
  undecided autonomous workers receive `--no-approve`. A two-minute
  `startup_blocked` hint can settle a default wait. Cleanup stops pruning other
  worktrees; salvage aborts its own conflicting rebase; tmux identity uses a
  kernel start identity rather than wall-clock-derived seconds.
- **0.23.0:** a live Pi worker with no transcript progress for two hours can
  settle a default wait with `no_progress`. Both hints are read-time signals,
  not terminal status changes; `--fail-on-error` treats them as errors and
  `--terminal` ignores them. Skills now make the conductor responsible for
  pushing after a worker's local merge. Terminal control-file cleanup and
  upgrade admission were repaired.
- **0.23.1–0.23.3:** idle residents can survive upgrade admission and resume
  under the new binary; skills sequence answer before wait; clean, fully
  integrated worktrees containing submodules can be removed after preservation
  checks, and retained done runs can be discarded.
- **0.23.4:** explicit `run create --no-parent` changes the worker guidance and
  makes `node ask` fail immediately with `no_parent`; it is opt-in and conflicts
  with parent-run and resident modes. cargo-dist changes 0.33.0 → 0.34.0.

These are source-confirmed changes, not just an assumption based on the minor
version. The trust change requires product adaptation; the wait hints also need
consumer review. [U2, U3, U4]

### Licences, dependencies, publisher evidence

The root LICENSE is byte-for-byte unchanged and remains MIT. Comparing both
Cargo locks found **only the taskfleet and taskfleet-core version changes**.
All **174 registry crate name/version/checksum triples** exactly match the
product's current Taskfleet licence records; there are no git crates or new
third-party dependencies. Consequently this bump introduces no new bundled
licence choice or build-script dependency. Existing alternatives include
MIT/Apache and an LGPL alternative, not a newly imposed LGPL requirement; use
the builder's existing SPDX allowlist and retain the complete notices. This
research compared locked identities; it did not redownload all 174 crate
archives to re-audit their contents. [U3, P1, P3]

The repository remains public, active, under `Open-Habitat`; the repository
move was already part of 0.21.0, not this interval. Cargo repository metadata
and LICENSE do not change. The release is published by the existing automated
GitHub release path. The workflow diff changes cargo-dist's installer version;
it still executes that upstream installer during upstream CI. Habitat instead
downloads the final archives and extracts the executable, **not** Taskfleet's
shell installer or Homebrew formula. No npm maintainer change applies to this
component. Account-control history was not independently audited. [U1–U3,
U5, P3]

**npm registry signatures and npm provenance: not applicable** to this delivery
channel. Both Linux downloads and `dist-manifest.json` matched the SHA-256
values reported by GitHub's release API. The asset set contains checksums and
source, but no separately named attestation bundle; a GitHub attestation lookup
for the arm64 archive digest returned 404. Therefore verified build provenance
is **not established** here. Checksums bind fetched bytes to release metadata;
they are not independent provenance or proof against a publisher compromise.
No new supply-chain concern was found that independently warrants `hold`.
[U1, U5, U8]

### Both runtime archive targets

The same GNU/Linux target names and member layout are available in both
versions. Independently fetched candidate archives matched these GitHub API
digests; executable sizes below were read from their tar members. [U1, U5]

| Product target | Upstream archive | 0.21.0 archive bytes | 0.23.4 archive bytes | Candidate executable bytes |
| --- | --- | ---: | ---: | ---: |
| linux-amd64 | taskfleet-x86_64-unknown-linux-gnu.tar.xz | 2,660,048 | 2,705,620 | 9,626,016 |
| linux-arm64 | taskfleet-aarch64-unknown-linux-gnu.tar.xz | 2,382,536 | 2,418,484 | 8,705,440 |

- amd64 SHA-256: `635590dba5ae07f1800b61d40e3bcd5d807fe969e8e031a6f1a0a5ca1aaf627f`
- arm64 SHA-256: `eb7dcea6ef8c873a7d6c00edd2ea0ffbdd5606a55506d090220856b286201240`

The downloads grow by 45,572 and 35,948 bytes respectively. Each binary remains
a native ELF, dynamically requiring libc and libgcc_s (amd64 also lists its
loader). `readelf --version-info` shows a highest required GLIBC symbol version
of **2.34** for each; the dist manifest reports Linux builders with glibc 2.35.
This is compatible with the project's Ubuntu 24.04 baseline, subject to the
normal native closure qualification. No per-target npm download is added.
Final `core.tar.gz` size cannot be inferred exactly from upstream compressed
sizes: the builder inventories the executable, licences and regenerated skills
and recompresses the whole core. [U5, P3, P7]

The arm64 candidate's `version --output json` ran successfully and reported
the expected version/commit. An attempted amd64 execution on the arm64 research
host returned `Exec format error`; amd64 received static ELF inspection only,
not execution qualification. Neither target's full core was built here.

## 2. Required product work and bump procedure

### Blocking integration: project trust

Habitat deliberately approves project resources for workspaces below the
person's source directory unless a saved denial or an unreadable trust store
prevents it. Both `internal/daemon/project_trust_linux.go` and
`runtime/core/agent-bin/pi` implement this without writing the person's trust
store. The shell launcher preserves any explicit Pi trust argument. [P2]

Taskfleet 0.22+ adds its own trust argument **before that wrapper runs**.
`harness/pi_trust.rs::resolve_with` chooses `--no-approve` for an autonomous
source without a saved decision; `run/spawn.rs::write_agent_launcher_with`
appends it to the launched Pi command. Habitat's wrapper sees the explicit flag
and suppresses its normal `--approve`. Thus the browser parent may load project
skills/settings/MCP/extensions while its worker omits them. A saved approval
for a source also overrides the wrapper's own per-worktree decision, so the
fix must cover source-versus-worktree trust, not just the missing-store case.
[U4, P2]

A disposable shell-level reproduction ran the **unchanged product launcher**
with a synthetic home/source checkout, no trust file, and a recording Node
shim (real Node executes the policy expression):

| Launcher input | Forwarded Pi trust argument |
| --- | --- |
| No trust flag (old Taskfleet behavior) | `--approve` |
| `--no-approve` (new upstream undecided-worker result) | `--no-approve` |

Both assertions passed. This proves argument precedence; the upstream source
proves how the argument is generated. It is not a full native Taskfleet → Pi
resource-discovery test. Do not solve this by indiscriminately stripping
`--no-approve`, forcing approval in every profile, or silently writing trust
entries: explicit user denial must still work. Recommend a focused integration
change that preserves Habitat's established policy while distinguishing a
Taskfleet-generated fallback from a person's explicit choice; agree the boundary
with upstream if the current argv contract cannot express that distinction.
The pin should wait for that resolution and a native regression test. [U4, P2]

### Mechanical records once the behavior is resolved

1. Regenerate **only Taskfleet's tool record** in
   `runtime/core/artifact-lock.json` with `scripts/rust-tool-lock.py` for
   `Open-Habitat/taskfleet v0.23.4`, the two archive names above and member
   format `{asset_stem}/taskfleet`. Record the candidate commit, both archive
   SHA-256s, commit-qualified LICENSE/Cargo.lock URLs and their digests, and
   all crate declarations. LICENSE bytes stay the same; Cargo.lock bytes and
   their digest change even though external crate records stay the same.
2. Update Taskfleet's accepted version in
   `internal/host/release_closure_linux.go::CoreAgentTools` and its fixture in
   `release_closure_linux_test.go`. Keep workmux at its independently pinned
   version; do not broaden acceptance to arbitrary versions.
3. Rebuild both native-target cores. `scripts/rust-tools-runtime.py` checks
   executable versions and crate identities/licences, runs the **new binary**
   to install its skills, and regenerates component/file hashes and notices.
   These generated payload records, core archive digest and release manifest
   must describe the new bytes; do not reuse an old core archive.
4. **No Taskfleet-driven change** to `runtime/core/package.json`, npm
   `package-lock.json`, browser lock, optional-profile locks or web package
   lock is required. No contract generation is required merely to change the
   binary pin. If wait-hint UI support is implemented, its wire changes must
   separately start in `contracts/v1/` and regenerate Go/TypeScript records.
5. There is **no carried Taskfleet source patch**: it ships as an upstream
   binary. The existing bridge patch in `runtime/core/bridge-patch.json`,
   applied by `scripts/core-runtime-build.py`, remains unrelated and must
   continue applying exactly once. The Pi wrapper and skills-loader extension
   are product-owned integration code, not upstream binary patches.

Sources: [P1–P3, P6, P7].

### Focused acceptance after implementation

- Extend `TestLauncherAppliesDaemonTrustRule` and
  `TestLauncherPinnedPiTrustsWorkspaceSkills`, plus the source trust tests,
  to exercise the **actual candidate's generated argv**, missing decisions,
  nearest saved denial/approval, malformed stores, explicit profile arguments,
  and resident resume. The existing wrapper-only tests cannot detect a new
  upstream argument unless it is supplied.
- Run daemon-focused checks through
  `scripts/test-focused.sh --area go --go-package ./internal/daemon`; review
  spinoff attribution/state, resident, wait-reminder and catch-up cases against
  candidate list/show/wait output. Add both new hint cases if adapting those
  consumers; never turn a diagnostic into completion or permission to kill.
- Run `python3 scripts/test-profile-runtime-build.py`, host-focused tests,
  especially `TestReleaseClosureCoreAgentTools`,
  `TestReleaseCoreAgentToolsObserved` and closure/platform checks. Build with
  `scripts/build-core-runtime.sh NEW_OUTPUT --target linux-amd64` and separately
  `--target linux-arm64` on native builders; qualify each via
  `OH_CORE_ARTIFACT_DIR=OUTPUT go test ./internal/host -run TestReleaseClosureBuiltCore`.
- In a throwaway home/repository, use the built agent path for a native headless
  create/cancel smoke and Pi RPC skill discovery, including project/personal
  skill precedence. Test the specific trust regression with a synthetic project
  skill. This proves one-UID integration, not installed-host isolation.

The release manifest must then pass the normal release closure verifier. These
are **future acceptance checks**, not results claimed by this research. [P2,
P4, P6, P7]

## 3. Product features touched

| Feature | Product paths and relevance |
| --- | --- |
| Delegation and project resources | `runtime/core/agent-bin/pi`, `taskfleet-skills.mjs`, `internal/daemon/project_trust_linux.go`, `pi_rpc_linux.go`: worker launch/trust and shipped workflow guidance. |
| Workers and worker history | `internal/daemon/spinoffs_linux.go`, `spinoff_activity_linux.go`, `spinoff_history_linux.go`, `run_owners_linux.go`, `web/src/text/spinoffState.ts`: native run discovery, attribution and status presentation. |
| Background waits and conversation catch-up | `internal/daemon/process-extension.mjs`, `processes_linux.go`, `wait_reminder_linux.go`, `wake_linux.go`: recognition of waits and what still counts as a live worker. |
| Resident worker continuation | `internal/daemon/resident_linux.go`: round state and resumption; upstream fixes admission/cleanup around idle residents. |
| Read-only worker terminals | `internal/daemon/terminal_linux.go`, `web/src/app/WorkerTerminal.tsx`: upstream attach identity and retained displays. |
| Worktree visibility/deletion | `workspace_worktrees_linux.go`, `workspace_delete_checks_linux.go`, `worktree_places_linux.go`: consume native ownership and preserved work; upstream cleanup becomes more precise. |
| Runtime installation/verification | `scripts/rust-tools-runtime.py`, `internal/host/release_closure_linux.go`: exact versions, licences, executable paths and packaged skills. |

Daemon filenames without a prefix in the table are under `internal/daemon/`.
These paths were inspected or located in the assessed tree; this is an impact
map, not a claim that every path requires editing. [P2–P6]

## 4. New capabilities — proposals, not bump scope

1. **Explain stalled startup and silent workers in the Workers view.** Consume
   `startup_blocked[_detail]` and `no_progress[_detail]` from list/show, carry
   bounded diagnostic facts through the contract and present inspect/steer/cancel
   guidance. They are advisory: a long legitimate tool call can look silent.
   Habitat currently does not decode these fields, and
   `process-extension.mjs::liveRun` still classifies such a run as live; review
   catch-up/rearming alongside the UI rather than merely adding a badge.
   Preserve current priority for questions, stronger attention and terminal
   states. [U2, U3, P4, P5]
2. **Explicit unattended creators.** A program that genuinely has no answering
   parent can opt into `--no-parent`; an agent conductor must not receive it
   just because creator IDs are absent. Any product automation adopting it
   needs an explicit owner for preserved work and local landings, since no
   worker push follows merge. Do not add it to ordinary delegation. [U2, U4]
3. **Upgrade-aware resident UX.** Surface an idle resident as preserved and
   resumable across binary activation, using native Taskfleet admission facts.
   Verify the product's own maintenance/admission boundary first; an upstream
   capability does not automatically authorize a product host upgrade.
   [U2, U3, P4]

## 5. Evidence and limits

Completed: tagged source/manifest/workflow diff; crates.io index inspection;
174-crate lock identity comparison; both candidate archive/API digest checks;
both ELF architecture/linkage checks; arm64 version/schema execution; synthetic
launcher argument-precedence reproduction. No provider, real user home or live
run was used for the reproduction. No pin, lock or product code was changed.

Not established: full candidate core closure on either architecture, amd64
execution, native Taskfleet-to-Pi skill discovery, mapped-user/browser behavior,
cryptographic build provenance, or independent publisher-account history.
The missing provenance evidence is disclosed rather than equated with a failed
signature. The concrete trust-policy conflict is sufficient for **needs-work**
even though the archive and licence checks look suitable.

Report validation: `git diff --check` and
`python3 scripts/validate-project-view.py` passed. No issue metadata changed.

## Sources

Upstream sources are pinned to the assessed tag where applicable; release/latest
and registry observations are time-specific.

- **U1:** [Candidate release](https://github.com/Open-Habitat/taskfleet/releases/tag/v0.23.4), [candidate API](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.23.4), [baseline API](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.21.0), [latest API](https://api.github.com/repos/Open-Habitat/taskfleet/releases/latest).
- **U2:** [Tagged changelog](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/CHANGELOG.md), sections 0.21.1 through 0.23.4 only; unreleased changes excluded.
- **U3:** [Complete comparison](https://github.com/Open-Habitat/taskfleet/compare/v0.21.0...v0.23.4), especially Cargo.toml, Cargo.lock, LICENSE, core schema, run DTO/list/show/wait, spawn, cleanup and upgrade admission.
- **U4:** [Pi trust resolver](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/crates/taskfleet/src/harness/pi_trust.rs), [launcher generation](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/crates/taskfleet/src/run/spawn.rs), [worker prompt generation](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/crates/taskfleet/src/harness/prompt.rs).
- **U5:** [Distribution config](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/dist-workspace.toml), [release workflow](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/.github/workflows/release.yml), [published distribution manifest](https://github.com/Open-Habitat/taskfleet/releases/download/v0.23.4/dist-manifest.json); ELF observations are from the Linux archives listed by U1.
- **U6:** [Workspace manifest](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/Cargo.toml), [CLI manifest](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/crates/taskfleet/Cargo.toml), [Cargo lock](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/Cargo.lock), [licence](https://github.com/Open-Habitat/taskfleet/blob/v0.23.4/LICENSE).
- **U7:** [crates.io sparse index](https://index.crates.io/ta/sk/taskfleet), entries 0.21.0 and 0.23.4.
- **U8:** GitHub REST repository metadata and digest attestation endpoint for the candidate arm64 SHA-256; the latter returned HTTP 404, so no successful attestation verification is claimed.
- **P1:** `runtime/core/{artifact-lock.json,package.json,package-lock.json,browser-lock.json}` at the assessed product revision.
- **P2:** `runtime/core/agent-bin/pi`; `internal/daemon/project_trust_linux.go`, `project_trust_linux_test.go`, `pi_rpc_linux.go`.
- **P3:** `scripts/rust-tool-lock.py`, `scripts/rust-tools-runtime.py`, `scripts/core-runtime-build.py`, `runtime/core/bridge-patch.json`, `runtime/core/taskfleet-skills.mjs`.
- **P4:** `internal/daemon/spinoffs_linux.go`, `resident_linux.go`, `spinoff_history_linux.go`, `spinoff_activity_linux.go`, `run_owners_linux.go`, `terminal_linux.go` and adjacent tests.
- **P5:** `internal/daemon/process-extension.mjs`, `processes_linux.go`, `wait_reminder_linux.go`, `wake_linux.go`; `web/src/text/spinoffState.ts`, `web/src/app/WorkerTerminal.tsx`.
- **P6:** `internal/host/release_closure_linux.go`, `release_closure_linux_test.go`; `scripts/test-profile-runtime-build.py`.
- **P7:** `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”.
