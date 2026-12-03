Verdict: needs-work

# Taskfleet 0.21.0 → 0.24.0

Assessed 2026-12-03, approximately 19:04 UTC, against product commit
`e2152c37814750680d8aa6247ed91b9761781e89` and upstream tag commit
`1ea20b18bab6e16d77928662e3be12ec95413552`. Only this report changes.

**Recommendation:** do not automatically raise the pin. The binaries and licence
delta look installable, but the new upstream Pi trust flags change Habitat's
existing unattended-worker behavior. Resolve that integration first; do not solve
it by blindly removing `--no-approve` or overriding a person's explicit denial.
The newer worker-health diagnostics also deserve a separate product proposal.

## 1. Installability and upstream changes

### Compatibility, including a product blocker

The tag-to-tag diff retains envelope/state schema 1 and config schema 2. The
released amd64 binary reports those versions and all 14 bundled skills at
0.24.0. No removed CLI flag or mandatory state migration was found in the
reviewed diff. Habitat's `taskfleetSpinoffVersion` accepts 0.24.0; its ordinary Go
JSON decoding tolerates added fields. This is not sufficient to call the bump
behaviorally mechanical. [U1, U2; P1]

**The blocking change arrived in 0.22.0:** Taskfleet's
`crates/taskfleet/src/harness/pi_trust.rs` resolves the source checkout's nearest
saved Pi trust decision, and `run/spawn.rs` appends `--approve` or `--no-approve`
to worker argv. An autonomous worker with no saved decision gets `--no-approve`.
An explicit trust flag in the selected profile takes precedence. Retries and
resident launches use this policy too. [U2, U3]

Habitat deliberately approves eligible managed workspaces for one launch,
unless a saved denial or an unreadable trust store prevents it. It does not
persist that approval. Its shipped `runtime/core/agent-bin/pi` launcher leaves
any explicit `--no-approve` unchanged. Thus a normal source workspace with no
saved decision, previously approved through Habitat's launcher, now starts its
Taskfleet worker with project-local Pi resources disabled. This affects project
skills/settings/extensions, not just an explanatory status field. Browser
conversations continue to use the daemon's existing policy, so the parent and
worker can diverge. [P2; U3]

A disposable launcher fixture confirmed the argv composition, using an unchanged
copy of the product launcher, a synthetic managed workspace, no trust file, and
a stand-in Pi CLI that prints its arguments:

| Input to the Habitat launcher | Forwarded trust flag |
| --- | --- |
| New absolute `--session` path, no trust flag | `--approve` |
| Same invocation plus upstream's `--no-approve` | `--no-approve`, no approval added |
| Same invocation plus `--approve` | `--approve` unchanged |

This is a reproduced launcher-level mismatch plus upstream source tracing, not
an end-to-end Taskfleet/Pi/model trial. The follow-up must preserve explicit
profile choices and saved denials while deciding how Habitat's one-run source
approval reaches workers. Merely making the product launcher override every
negative flag would erase the distinction between an undecided source and a
real denial. [P2; U3]

Other relevant changes across **all** intervening releases: [U1, U2]

- 0.21.1–0.22.0: teardown can proceed with a pane-unavailable diagnostic;
  creation rollback, resume and cleanup stop pruning unrelated worktree
  registrations; salvage aborts its own conflicting rebase; retained tmux
  identity uses kernel process identity rather than stepped wall-clock time.
- 0.22.0: `startup_blocked` detects autonomous Pi workers that never reach their
  first turn (default two minutes). Conductor skills support separate narrative
  and product roots.
- 0.23.0: `no_progress` detects an unchanged autonomous Pi transcript (default
  two hours); leaked terminal control files no longer obstruct upgrades;
  generated instructions correctly make merge the worker's last command and
  leave pushing to its conductor.
- 0.23.1–0.23.3: waiting residents can survive upgrade activation without an
  override; resume takes the admission lock; skills order answer before wait;
  clean, fully preserved submodule worktrees can be removed, and `run discard`
  accepts completed runs with retained work.
- 0.23.4: opt-in `--no-parent` records that no parent will answer; `node ask`
  then refuses immediately. Existing parented launches retain their behavior.
- 0.24.0: cancel can record `--reason` (`--note` remains supported); merges can
  advance an unchecked-out source branch under the merge lock and atomic ref
  comparison; Pi model-error/rate-limit diagnostics appear after a five-minute
  grace. Caller-owned runs retain their checked-out-source requirement.

The new `startup_blocked`, `no_progress` and `turn_error` fields are read-time
signals, not terminal states or new durable events. Default `run wait` can wake
for them, `--fail-on-error` treats them as errors, and `--terminal` ignores them.
Do not interpret these wakes as completed work. Habitat currently does not read
these three Taskfleet signals in `nativeSpinoff` or its catch-up helper; it can
still label such a pending run as working. That is a product integration gap,
not a claim that upstream has failed the run. [U1, U2; P1, P3]

### Runtime requirements and both archive targets

Taskfleet is a prebuilt Rust CLI, **not an npm dependency**. It has no Node
`engines` requirement or npm native addon. The product's actual artifact lock
pins Node **22.23.5**, Pi **1.5.2**, and workmux **0.1.278**; the older Node version
in the general testing instructions is not the runtime lock. No Node or workmux
pin change is implied by the upstream manifest diff. Pi's trust flag semantics,
not Node ABI compatibility, are the relevant integration change. Taskfleet's
workspace uses Rust edition 2021 and declares no workspace `rust-version`;
building Rust is not part of Habitat's binary installation. [U2, U4; P2, P4]

Downloaded both official GNU/Linux archives and matched their SHA-256 values to
the GitHub release API's asset digests. Inspected both with `file` and `readelf`:

| Product target / upstream target | 0.21.0 archive bytes | 0.24.0 archive bytes | 0.24.0 executable bytes | SHA-256 of candidate archive |
| --- | ---: | ---: | ---: | --- |
| linux-amd64 / x86_64-unknown-linux-gnu | 2,660,048 | 2,719,192 | 9,676,264 | `80e5c56ef0a33020a75451f2477e4b7735df3243fb6eac2f4309bd6d38ff00f9` |
| linux-arm64 / aarch64-unknown-linux-gnu | 2,382,536 | 2,430,992 | 8,751,096 | `16a6d1b1fa1e44c1e17be49b26bc09f19565f727b40d92f83781386621918930` |

Both are dynamically linked ELF executables with maximum referenced GLIBC
version 2.34, needing `libc.so.6` and `libgcc_s.so.1`; amd64 also lists its ELF
loader. These are GNU, not musl, binaries. Each archive contains the executable,
LICENSE, README and changelog under the expected target prefix. There is no
per-machine download during Taskfleet installation: Habitat extracts the
matching pinned member. These sizes describe upstream inputs, not the rebuilt
core archive, whose notices and generated skills must also be regenerated.
The amd64 binary's version command ran successfully; arm64 execution and both
full native core builds remain untested. [U5, U6; P5]

### Licence and supply chain

- Upstream remains MIT. Both downloaded archives' LICENSE hashes are
  `4b3e68f175af4696e2617c7273e508abc9e97aa0a34c9c4fb427868536734032`, identical
  to the existing lock; the tag diff does not change LICENSE. [U2, U5; P4]
- Cargo.lock retains the same dependency names: 174 registry crate records and
  no git crates. Apart from the two workspace version increments, the only
  dependency delta is `pin-project-lite` **0.2.17 → 0.2.19**. Its downloaded
  crate matches Cargo.lock checksum
  `f120c8d5021b34abd2f2ffd7ee96687cbcd6c54a3e68d86b6169f4a5cd480ffe` and still
  declares `Apache-2.0 OR MIT`, accepted by the product allowlist. Its manifest
  has `build = false`. No unexpected new dependency or changed third-party
  licence declaration was found in this delta; the full builder must still
  recheck every crate's bytes and declarations. [U2, U7; P4, P5]
- The relevant registry is crates.io, not npm. Its sparse index lists Taskfleet
  0.24.0 as **not yanked**, published `2026-12-03T17:32:51Z`. The downloaded
  crate matches index checksum
  `1827cb9a63f38fcb9834089ad1740ece2a5d14f9889a38473a7fdfba1293d1e8`, and its
  `.cargo_vcs_info.json` identifies the same tag commit. The changed dependency
  is also not yanked. npm registry signatures and npm provenance are **not
  applicable** to this acquisition path. [U7, U8]
- GitHub's latest stable release was still v0.24.0 at inspection: neither draft
  nor prerelease, published `2026-12-03T17:34:41Z`, about 90 minutes old. It is
  not superseded at that observation time; that short age provides little
  soak evidence. The release is automation-authored. The repository and package
  repository fields remain under `Open-Habitat/taskfleet`; the organisation
  move had already happened at 0.21.0. No new ownership transition appears in
  this diff, but historical registry-maintainer continuity was not independently
  established. [U1, U2, U5, U9]
- Release tooling changes cargo-dist **0.33.0 → 0.34.0**. The official shell
  installer is an asset, but Habitat does not execute it or run `cargo install`.
  The existing Taskfleet `build.rs` is unchanged and is not executed when
  unpacking the release binary. No new product install script is introduced.
  [U2, U10; P5]
- **No verified provenance attestation is claimed.** The inspected release
  workflow contains no attestation-producing step; querying GitHub's
  repository-attestations endpoint for the amd64 digest returned HTTP 404.
  The crates.io REST metadata requests returned HTTP 403; sparse-index and
  crate downloads succeeded instead. A checksum, GitHub asset digest or crate
  VCS file establishes consistency, not a cryptographic source-to-binary build
  attestation. These limitations are not evidence of a compromise, nor grounds
  to describe a verified signing chain. [U5, U8, U10, U11]

## 2. What a later bump must change and prove

**First resolve the trust integration above.** It is a behavior/policy question,
not an artifact-lock regeneration. Recommend preserving Habitat's existing
managed-workspace policy through an explicit integration that distinguishes
absent trust from denial; qualify initial spawn, retry and resident resume with
both the product launcher and a user-supplied Pi earlier on PATH. Do not write
Pi trust/settings as a side effect of a dependency bump. [P2; U3]

After that resolution, the mechanical packaging scope is: [P4, P5, P6]

1. Regenerate only Taskfleet's `tools` record in
   `runtime/core/artifact-lock.json` with `scripts/rust-tool-lock.py` using tag
   v0.24.0, both GNU/Linux release asset names, and member
   `{asset_stem}/taskfleet`. Include the exact commit, both binary SHA-256s,
   commit-addressed LICENSE and Cargo.lock URLs/digests, and the complete crate
   licence/checksum records. Keep workmux and Node unchanged.
2. Raise `CoreAgentTools["taskfleet"]` in
   `internal/host/release_closure_linux.go` and the matching fixture in
   `internal/host/release_closure_linux_test.go`. No daemon version threshold
   change is needed: 0.24.0 already satisfies its minimum.
3. Build fresh core archives on **each native target**. The builder retains
   `licenses/taskfleet/LICENSE`, Cargo.lock and each crate's notices/manifests;
   regenerate Taskfleet's 14 skills from the candidate binary, not a local
   installed skill tree. Regenerate component/file inventories, artifact
   descriptors and the release manifest/digest. An old core archive cannot
   represent the new pin. [P5, P6]
4. A Taskfleet-only bump does **not** regenerate `runtime/core/package-lock.json`,
   the Pi fixture lock, `web/package-lock.json`, `browser-lock.json`, Ubuntu
   requirements, or optional-profile locks. There is no carried Taskfleet source
   patch. Keep the unrelated Claude bridge source patch in
   `runtime/core/bridge-patch.json` and the product launch/skill-discovery
   extensions; a trust adaptation may deliberately change the launcher, but is
   not an upstream binary patch. [P4, P5]

Focused evidence required for implementation:

- `python3 scripts/test-profile-runtime-build.py`: target completeness,
  consistent versions, Cargo.lock membership, licence and digest refusal paths.
- Host package tests through `scripts/test-focused.sh --area go --go-package
  ./internal/host`, including `TestReleaseClosureCoreAgentTools`,
  `TestReleaseCoreAgentToolsObserved` and the other closure/architecture tests.
- Daemon package tests through the same focused runner for
  `./internal/daemon`: extend `project_trust_linux_test.go` to exercise the
  **candidate's actual generated argv**, not only the wrapper in isolation.
  Cover missing/true/false/malformed trust, explicit flags, initial sessions,
  retries and residents. Test the disabled project-resource case as well as a
  successful launch. Existing spinoff, resident, wake, catch-up and process tests
  establish current product projections, not support for new fields. [P1–P3, P6]
- `scripts/build-core-runtime.sh --target linux-amd64 <fresh-absolute-output>` and the
  equivalent native arm64 build; run `TestReleaseClosureBuiltCore` with
  `OH_CORE_ARTIFACT_DIR` pointing to each build. Exercise the archive's own
  Taskfleet → launcher → pinned Pi path in a disposable HOME/repository,
  followed by cancellation. Use Pi RPC `get_commands` to verify bundled skills
  and personal/project precedence. Neither ELF inspection nor mocked argv is
  native arm64, mapped-user, model-turn or Workers-panel qualification. [P6]
- If adopting the optional diagnostic UI, additionally change schemas first,
  regenerate contract bindings and run contract drift checks plus focused
  worker/process browser tests. Those enhancements are not silently included
  in a pin bump. The full release gate belongs on the integrated release tree.
  [P3, P6]

## 3. Product features touched

| Feature | Product paths and effect |
| --- | --- |
| Delegation and project resources | `runtime/core/agent-bin/pi`, `runtime/core/taskfleet-skills.mjs`, `internal/daemon/agent_path_linux.go`, `project_trust_linux.go`, `pi_rpc_linux.go`: executable selection, inherited trust and bundled skills. |
| Workers and their histories/workspaces | `internal/daemon/spinoffs_linux.go`, `spinoff_history_linux.go`, `spinoff_work_linux.go`, `workspace_worktrees_linux.go`, `run_owners_linux.go`; `web/src/components/Spinoffs.tsx`, `WorkerHeader.tsx`: native attribution, transcript availability, worktree lifetime, status and retained work. New teardown/merge behavior reaches these without inventing a second run store. |
| Waiting, resuming and named helpers | `internal/daemon/resident_linux.go`, `process_taskfleet_linux.go`, `wake_linux.go`, `wait_reminder_linux.go`, `process-extension.mjs`; `web/src/components/ProcessTray.tsx`, `BackgroundStrip.tsx`: round completion, stopped-conversation catch-up and pending-run interpretation. The new health fields are not yet projected. |
| Runtime installation and checks | `scripts/rust-tool-lock.py`, `scripts/rust-tools-runtime.py`, `scripts/core-runtime-build.py`, `internal/host/release_closure_linux.go`, `apply_native_linux.go`: verified bytes, notices, allowed executables and observed runtime state. |

These are integration surfaces identified in the product source, not a claim
that every one requires editing. [P1–P6]

## 4. New capabilities — proposals, not bump scope

1. **Worker health in the browser and catch-up.** Project startup blockage,
   inactivity and model/rate-limit errors from native Taskfleet reads. Add a
   bounded diagnostic representation in the browser contract and daemon DTOs,
   display it in Workers/ProcessTray, and align stopped-wait and catch-up logic.
   Keep read-time health separate from terminal failure; never parse provider
   reset prose into a promised retry time. Test grace periods, precedence,
   clearing on progress and exclusions for interactive/caller-owned workers.
   [U1–U3; P1, P3]
2. **Cancellation explanations.** If the product adds or expands a cancellation
   action, pass a bounded `--reason` and show native `cancel_reason` in detail
   views. Retain `--note` compatibility and distinguish node-only cancellation
   from whole-run cancellation. Do not infer this from status alone. [U1, U2]
3. **Unattended producers without a parent.** A future product-owned scheduler
   that directly creates runs with nobody available to answer can explicitly
   use `--no-parent` and expose that limitation. Do not add it to ordinary
   conversation-owned workers or infer it from missing attribution. [U1, U2]
4. **Feature-branch conductors.** Upstream can now land into a local source
   branch without keeping it checked out. Product workflows could use this to
   avoid an otherwise idle source checkout; qualify dirty/moved refs, salvage
   and recovery before exposing such a workflow. This grants no push authority
   and does not change caller-owned-run rules. [U1, U2]

No new issues were filed or scheduled by this research.

## 5. Verdict and evidence boundary

**needs-work**, not `hold`: the candidate is currently stable/not yanked, both
required binaries are available and digest-consistent, and the dependency and
licence delta does not reveal a packaging blocker. However, the reproduced trust
composition changes an existing product behavior, so pin/lock edits and closure
checks alone cannot qualify it. Resolve and test that integration before taking
the release. The diagnostic proposals remain separately scoped.

Executed during research: tag-to-tag source/manifest/lock review; release and
registry metadata reads; both binary downloads with digest, ELF and licence
checks; amd64 `version`; isolated amd64 skill installation (14 skills); and the
three-case synthetic launcher experiment. No pin changes, product code edits,
full builds, upstream test suite, real worker/model launch or arm64 execution
were performed. `python3 scripts/validate-project-view.py` passed (15 pages),
and whitespace validation passed. These report landing checks are not release
acceptance.

## Sources

Upstream sources (tagged source unless an API/index observation is named):

- **U1:** [Complete changelog through v0.24.0](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/CHANGELOG.md).
- **U2:** [v0.21.0…v0.24.0 source comparison](https://github.com/Open-Habitat/taskfleet/compare/v0.21.0...v0.24.0), inspected locally as the full Git diff, including `Cargo.lock`, manifests, reducer/schema, run handlers, launchers, supervisor and bundled skills.
- **U3:** [Pi trust resolver](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/crates/taskfleet/src/harness/pi_trust.rs) and [spawn integration](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/crates/taskfleet/src/run/spawn.rs).
- **U4:** [Workspace manifest](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/Cargo.toml) and [CLI manifest](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/crates/taskfleet/Cargo.toml).
- **U5:** [Candidate release](https://github.com/Open-Habitat/taskfleet/releases/tag/v0.24.0) and [release API with asset sizes/digests](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.24.0); downloaded GNU/Linux assets inspected as described above.
- **U6:** [Baseline release API](https://api.github.com/repos/Open-Habitat/taskfleet/releases/tags/v0.21.0).
- **U7:** [Changed crate sparse index](https://index.crates.io/pi/n-/pin-project-lite) and [0.2.19 crate bytes](https://static.crates.io/crates/pin-project-lite/pin-project-lite-0.2.19.crate).
- **U8:** [Taskfleet sparse index](https://index.crates.io/ta/sk/taskfleet) and [0.24.0 crate bytes](https://static.crates.io/crates/taskfleet/taskfleet-0.24.0.crate).
- **U9:** [Latest release API](https://api.github.com/repos/Open-Habitat/taskfleet/releases/latest), observed at the assessment time, not a promise about later releases.
- **U10:** [Release workflow](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/.github/workflows/release.yml), [dist configuration](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/dist-workspace.toml), and [unchanged build script](https://github.com/Open-Habitat/taskfleet/blob/v0.24.0/crates/taskfleet/build.rs).
- **U11:** [Candidate amd64 attestation lookup](https://api.github.com/repos/Open-Habitat/taskfleet/attestations/sha256:80e5c56ef0a33020a75451f2477e4b7735df3243fb6eac2f4309bd6d38ff00f9), HTTP 404 at inspection; no attestation verification performed.

Product sources at the assessment commit (repository-relative paths):

- **P1:** `internal/daemon/spinoffs_linux.go` (`nativeSpinoff`, `taskfleetRead`, `spinoffState`, `taskfleetSpinoffVersion`) and adjacent spinoff tests/history/work readers.
- **P2:** `runtime/core/agent-bin/pi`, `internal/daemon/project_trust_linux.go`, `project_trust_linux_test.go`, `pi_rpc_linux.go`, `agent_path_linux.go`, `runtime/core/taskfleet-skills.mjs`.
- **P3:** `internal/daemon/process-extension.mjs` (`liveRun`, `readSpinoffs`), `process_taskfleet_linux.go`, `wake_linux.go`, `resident_linux.go`, corresponding tests, `contracts/v1/`, and the web component paths listed above.
- **P4:** `runtime/core/artifact-lock.json`, `package.json`, `package-lock.json`, `browser-lock.json`, `bridge-patch.json`.
- **P5:** `scripts/rust-tool-lock.py`, `rust-tools-runtime.py`, `core-runtime-build.py`, `build-core-runtime.sh`, `test-profile-runtime-build.py`, `internal/host/release_closure_linux.go` and its tests.
- **P6:** `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md` (Build and verify runtime archives).
