# Result: Taskfleet 0.37.0

## Release and upgrade

Taskfleet `v0.37.0` is commit `4aa3a66fc3914dbadd88b884dff6a759d618f20e`. Both Linux GNU archives matched the published SHA-256 sidecars and `dist-manifest.json`. The regenerated Rust tool lock pins the tagged LICENSE, Cargo.lock and all 176 crates. The v0.4.0 Habitat release manifests for both architectures identify the same 0.36.0 binaries as the upstream archives.

| Target | Archive SHA-256 | Executable SHA-256 |
| --- | --- | --- |
| Linux amd64 | `e57cce6005082625159f9019e89c91728cb7b117e02f9dfdfa4eff0e695a4973` | `5b472de65fab91f4ada7697e6bca88e39112de716fb8a9ceae409fcdb2a56c7e` |
| Linux arm64 | `cf5f93bdb6237509f0550601f7ab08e25cdb1e415b40771d0a30a7050c9d4a78` | `b99239da2dc6793e0d7b0746aefaa7f74b90a3654790dde595bd9a116719e56a` |

- State schema remains 5. The v0.4.0 → successor descriptors select `isolated-5` / `router-only-v1`: no migration or change to retained writer links. Exercised the descriptor generator with both published v0.4.0 manifests and synthetic successor package/core descriptors. Verification contract v15 accepts the new core pin and amd64 qualification pair.
- `TestTaskfleetUpgradeFiveRouterNative` passed fresh, quiescent, live-worker, waiting-helper and waiting-helper-without-supervisor cases with both released amd64 binaries. The original worker finished normally and reported through its old writer. The waiting helper kept its state and supervisor identity. `TestTrialNativeUpgradeHome` also passed fresh, schema 3, empty isolated-4, earlier and previous isolated-5, live worker and waiting helper, using released writers and the disposable user-manager stub.
- Captured 0.37.0 `version`, `init-isolated` and `upgrade-lock` replies for strict probe/gate tests, including fresh, admitted and retained-writer states. Native continuity is qualified on amd64 only; the arm64 archive and descriptor were checked, but no arm64 native trial or installation was used.

## Waits and agent guidance

The routine completion wait and the unwaited-run reminder use `--ignore-context-notices`. A size threshold alone does not need a new turn when the agent only wants the result. A conductor who may act on a threshold should omit the flag; neither mode suppresses a worker's question. A wait restarted after Pi stops keeps the same choices available.

Habitat does not decode the Taskfleet wait envelope into its own run state. The process bridge decodes its own typed records and keeps command stdout and stderr as separate text streams; catch-up and ownership read the native `run list`/`run show` records instead. The captured 0.37.0 output combines a JSONL notice on stderr with `context_size_notices` in stdout's final envelope. The pinned Pi device replay keeps the notice visible during the live wait and wakes once at ordinary exit.

## Release handoff

Build fresh **core runtime archives for Linux amd64 and arm64**, including updated closure descriptors and bundled Taskfleet skills. Do not reuse the v0.4.0 core archives. Use v0.4.0's 0.36.0 pin for the router-only cutover. No push, release, deploy or installation change in this worktree.

## Changelog

- Bundle Taskfleet 0.37.0 and let agents wait for worker results without waking on context-size notices alone.
