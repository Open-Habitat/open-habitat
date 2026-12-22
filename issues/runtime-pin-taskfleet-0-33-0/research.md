Verdict: needs-work

Both Linux binaries look suitable, but a lock-only update would put the router
in the wrong place, leave the upgrade unqualified and break Habitat's strict
capabilities decoder. Qualify the pin separately from enabling manual chats.

## Compatibility and supply chain

The [release](https://github.com/Open-Habitat/taskfleet/releases/tag/v0.33.0)
was the latest stable at inspection, about two hours after publication
(2026-12-21 22:18 UTC). The [five-commit diff](https://github.com/Open-Habitat/taskfleet/compare/v0.32.0...v0.33.0)
adds an optional manual Pi launch check. No required worker flag or store
migration. On amd64, the two released `version --json` replies matched after
removing version, commit and skill CLI versions: still isolated-5, native
schema 5, retained writers for 3 and 4. Older writers **cannot control new
tuple-bound conversations**; keep a capable writer until those end.

There is a consumer break even without opting in. In a disposable home with
an unqualified structured Pi profile, `run capabilities --profile chat --json`
added `data.expected_launch_supported: true` and `data.expected_launch: null`
without changing schema 1. The [qualified fixture](https://github.com/Open-Habitat/taskfleet/blob/v0.33.0/contracts/pi-conversation-v1/expected-launch.json)
has an object instead. `decodeTaskfleetCapabilities` in
`internal/daemon/taskfleet_capabilities_linux.go` rejects unknown members, so
both fail. This decoder currently has test callers, not a live Settings path.
Model both fields explicitly, retain strict decoding and probe checks, and
refresh qualified, unqualified and unknown fixtures. Do not treat a preview
as approval.

The [old](https://github.com/Open-Habitat/taskfleet/releases/tag/v0.32.0) and
new releases share the repository and automated publisher. No maintainer,
build-script or release-workflow change appears in the diff; registry owner
history was not verified. The crates.io indexes for
[taskfleet](https://index.crates.io/ta/sk/taskfleet) and
[taskfleet-core](https://index.crates.io/ta/sk/taskfleet-core) showed both
versions unyanked. MIT LICENSE bytes match the existing lock on both targets.
Only the two workspace versions change in [Cargo.lock](https://github.com/Open-Habitat/taskfleet/blob/v0.33.0/Cargo.lock):
all 176 registry pins and checksums, hence bundled licence inputs, are unchanged;
no git crates. Habitat extracts a Rust ELF, not an npm package. No installer,
new native Node module, Node engine constraint on core's 22.24.0, npm signature
or npm provenance applies. GitHub's attestation lookup returned 404 for both
candidate archive digests; checksums verify bytes, not independent provenance.

Downloaded both versions from GitHub Releases. Old SHA-256s matched
`runtime/core/artifact-lock.json`; new ones matched GitHub asset digests and
`.sha256` sidecars. Sizes in bytes, not estimates of compressed core size:

| Target / GNU tar.xz | Download 0.32 → 0.33 | ELF 0.32 → 0.33 | Candidate archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 / x86_64 | 3,717,680 → 3,734,748 | 13,467,616 → 13,530,744 | `5b2307022710eb4e9eed55a2a3490b38fe337267a3388957145d72e40a30e6c0` |
| linux-arm64 / aarch64 | 3,287,556 → 3,300,344 | 12,029,144 → 12,058,096 | `359d5953cb184a6fbcb67fb7c61f1e557742511b768aff6665250887e729123b` |

`readelf -d -V` showed unchanged dependencies per target (libc, libgcc_s,
plus the amd64 loader on amd64), highest GLIBC requirement 2.34 on both.
Arm64 was inspected, not executed. No core build or upgrade was run here.

## Pin and qualification work

1. Regenerate only the Taskfleet `tools` record with `scripts/rust-tool-lock.py`
   (`taskfleet Open-Habitat/taskfleet v0.33.0`, the x86_64 then aarch64
   `taskfleet-<arch>-unknown-linux-gnu.tar.xz` assets, `'{asset_stem}/taskfleet'`).
   Check commit `2cfcd987317e02c2c115692ea7d7e29ccd88233c`, both targets,
   LICENSE and Cargo.lock URLs/digests and crate SPDX records. Let the core
   build regenerate notices, skills, file and component inventories. No
   Taskfleet source patch, bridge patch change, package-lock, browser lock,
   workmux or optional profile update. See `runtime/core/AGENTS.md`.
2. Extend `scripts/rust-tools-runtime.py`'s isolated layout list so
   `scripts/core-runtime-build.py` installs the guard and legacy shim, never
   the raw router on PATH. Raise `bundledTaskfleet` (feeds `CoreAgentTools`),
   retain 0.32 explicitly in `schemaFiveTaskfleet`, and qualify 0.32 → 0.33
   as `router-only-v1` in `internal/host/release.go` and
   `scripts/successor-descriptors.py`. Keep the separate staged 0.29.1 → 0.33
   path subject to real admission tests; do not infer arbitrary skips from
   identical schema numbers. `internal/host/upgrade_taskfleet_linux.go` checks
   the exact edge and both router **file** hashes, not archive hashes.
   Update the operations edge list and advance `RuntimeVerificationContract`
   from v11 with both `TestVerificationContractSource` goldens: accepted
   manifests change (`internal/host/AGENTS.md`).
3. Capture the released version fixture, extend edge/refusal tests and use
   the actual 0.32 predecessor in `upgrade_taskfleet_five_linux_test.go`.
   Update `internal/daemon/worker_model_linux_test.go`'s exact version check.
   Run `python3 scripts/test-profile-runtime-build.py`, then build fresh
   core on each native target with `scripts/build-core-runtime.sh --target
   <target> <new-output>`. Verify with matching integrations and
   `runtime-release manifest` per `docs/operations.md` § Build and verify
   runtime archives. Exercise successor descriptors and rejection of an
   unsupported edge.
4. Follow `TESTING.md`'s real-binary setup for `TestTaskfleetUpgrade*`
   (ready and incomplete homes, live and waiting runs, retained writers and
   recovery), `TestVerificationContractSource`, `TestReleaseClosure*` with
   `OH_CORE_ARTIFACT_DIR` and `TestReleaseCoreAgentToolsObserved` in
   `./internal/host`. Run `scripts/test-focused.sh --area go --go-package
   ./internal/daemon` with `OH_TASKFLEET_TEST_BIN_DIR` pointing at built
   `payload/runtime/agent-bin` and a user manager for real worker model
   checks. Include released capability replies and `TestTaskfleetPiSettingsRealProbe`
   with synthetic probe inputs. Check guarded create/cancel and Pi skill
   precedence in a disposable repository. Skipped native cases are not proof.

## Product reach and separate proposal

The core pin reaches every installation. `internal/daemon/agent_path_linux.go`
and `runtime/core/taskfleet-skills.mjs` expose delegation; daemon
`taskfleet_list_linux.go`, `spinoffs_linux.go` and `process_taskfleet_linux.go`
read worker inventory, details and process state. The upgrade owner protects
continuing work. The new launch feature is not a switch of the browser's Pi
controller or a new worker capability.

For the separate `harness-owner-actions` experiment, use the upstream
[manual conversation contract](https://github.com/Open-Habitat/taskfleet/blob/v0.33.0/docs/RUN-CONVERSATION.md)
and `scripts/conversation-pi-smoke.py`. Independently approve standalone Pi's
path/hash, harness, profile, provider/model, ordered extension paths/hashes,
launch identity and native store path. Compare the full preview, pass the
approved object to `run create --expected-launch`, persist the key and request
for exact replay, and surface mismatch or pending reservation without unbound
fallback. Test drift at create and parked resume, replay and older-writer
refusal. Habitat still needs owner/workspace checks on every access, permission
UI and separate store attestation. Keep integrations, participants and the
process socket disabled until separately qualified. None belongs in the pin.
