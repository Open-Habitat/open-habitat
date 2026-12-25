# Result: Taskfleet 0.36.0

## Release evidence

Taskfleet 0.36.0 is published at tag `v0.36.0`, commit `83b63b59752121a383efe0c7c70dec55488c6afc`. Both Linux GNU archives matched their published sidecars and `dist-manifest.json`; the extracted executables report `state_schema_version: 5` and supported state schemas 1–5.

| Target | Archive SHA-256 | Executable SHA-256 |
| --- | --- | --- |
| Linux amd64 | `b62c76f0c149111bb499cc62ff14542911c8ff71dff3829e47be0774aee26dca` | `80c2f8f42088875448a37238a60030df3e0979261613ac81bbde8e41feb8b58a` |
| Linux arm64 | `c7139334b747d0f75f17424c92a0f73cae20a7532921ad855918022ba99e53dc` | `4d8ad4ec8b8187ecdddbf1740a44126d58868ecdc88ae9dc71e437cbae39de71` |

`runtime/core/artifact-lock.json` was regenerated with `scripts/rust-tool-lock.py` from the published tag, including LICENSE, Cargo.lock and all 176 locked crates. `bundledTaskfleet`, release closure, successor descriptors and the Rust tool executable path now name 0.36.0; 0.34.0 is the router-only predecessor and 0.35.0 is skipped. The runtime contract stays `runtime-release-v13`; only the source tripwire golden moved.

## Qualification

- Captured unmodified `version --json` replies from the released 0.34.0 and 0.36.0 amd64 binaries, including the standalone `active_policy: null`, isolated-5 admitted, and retained schema-four writer shapes, and fed them to the strict probes.
- Captured unmodified 0.36.0 `run init-isolated`, `run upgrade-lock` (quiescent `receipt: null`), and staged-isolated-4 predecessor-required replies and fed them to `stageTaskfleetHome` and `qualifiedTaskfleetGateReply`.
- `TestTaskfleetUpgradeFiveNative` ran the released 0.34.0 predecessor through the router-only states (fresh, quiescent, live worker, waiting helper and helper without supervisor) and the released 0.36.0 successor, using the 0.34.0 binary for every predecessor action. A live worker started by 0.34.0 ended with its report after the switch, and schema-5 records and supervisor identities were preserved. The staged 0.29.1 → 0.36.0 owner path passed the same states, including interrupted callback recovery and old-worker report delivery.
- `TestTrialNativeUpgradeHome` ran the released 0.36.0 target through `run upgrade-home` with released writers on fresh, legacy schema-3, empty isolated-4, earlier isolated-5 and previous (0.34.0) isolated-5 homes. Live worker and waiting helper homes were added: the old 0.34.0 worker finished normally with its report, and the waiting helper kept its run, supervisor and round state across admission.
- Ran `TestTrialNativeUpgradeHome` with `GOFLAGS=-tags=newest_release_trial`, with a scratch user-manager stub that starts non-notify services in the background as `systemd-run` does (the tag's fixture stub waits foreground for `exec`, which blocks the tmux service).

## Decisions for later review

- **0.35.0 is not a predecessor.** 0.35.0 was published upstream but never shipped in Habitat. `taskfleetRouterOnlyPredecessor` maps only 0.36.0 to 0.34.0; successor descriptors accept the 0.29.1 → 0.36.0 staged edge and the 0.34.0 → 0.36.0 router-only edge.
- **Older writers keep schema 5.** 0.36.0 adds only optional run fields (`context`, `context_size` notices, continuation links). A 0.34.0 writer may drop an optional observation but does not change lifecycle, so the router switch needs no writer link change.

## Limits

- Qualification is native amd64 with synthetic homes, two released binaries and a test user-manager stub; no installed host, arm64 hardware or live provider was used.
- This task continues with the 0.36.0 reply handling and archive changes; this section is updated below when they land.

## New Taskfleet 0.36.0 replies

- A Taskfleet `run wait` ending with exit 4 (`check-in`) or 5 (`context-size`) now reads as a neutral wait outcome in the browser process list, with its own label and explanation, and as a success notice in the agent's history: `Process "<name>" returned a Taskfleet check-in|context-size notice after Ns; the worker goes on.`
- The bundled `@aliou/pi-processes` 0.10.9 is patched through the existing `runtime/core/bridge-patch.json` list: `classifyProcessEnd` returns `success` for a Taskfleet wait exit 4/5, so the wait is not a crash and still ends the wait in branch facts; the notification service gives the neutral summary and uses the stronger of `onSuccess`/`onFailure`, so the default settings, an `onFailure`-only wake rule and context delivery all reach. The patches apply exactly once in `scripts/prepare-pi-test-deps.sh` and the release build.
- Catch-up, the worker wait mark, and the wait-reminder rule already keep the live run working and treat the ended wait as ended; tests now lock that an ended check-in/context-size wait is not a cut-off wait and does not settle the worker.
- `nativeSpinoff` accepts the real released 0.36.0 `run show` reply with `context_size` and its null fields (`internal/daemon/testdata/taskfleet-0.36.0-run-show.json`; acceptance only, since the opened view and row show nothing new about size). `run_closed` passes through the owner CLI create decoder as a named refusal; the manual-conversation create can receive it when the workspace is inside a cancelled run's worktree. `merge_in_progress` comes from worker cancel, not the conversation End path, so its handling stays with the archive branch. `handed-over` was already handled on main.

### Proof

- `node --test --test-name-pattern "Taskfleet wait check-in" internal/daemon/pi-device-test/turn-modes.test.mjs` passed with the patch, and failed with the two pi-processes patches reversed (crash classification / failed-with-exit message and no wake for the `onFailure`-only case).
- `processes.test.ts`, `ProcessTray.test.tsx` and `BackgroundStrip.test.tsx` cover exit 4/5 labels, the expanded explanation and the still-working worker.
- Independent Claude review (`claude-fable-5-2`, verifier call `ff23ec6b8649419ba916a13c80c2ac11`, receipt `2026-12-25-llm-review-taskfleet-0360-reply-handling`) found five should-fix issues; all were confirmed and fixed: the wait-command regex now follows the daemon grammar, wait notices take the stronger notify attention, the catch-up test derives `waited` from branch facts, the tray test keeps crash for non-wait cases and checks the expanded context-size text, and the unreachable owner-CLI `merge_in_progress` handling was removed.
- `TestTaskfleet036RunShowRealReply`, `TestTaskfleetOwnerNamedRefusals`, `TestTaskfleetWaitNoticeClosesWait` and the companion `catch-up.test.mjs` case pass. The Pi harness also proves a chained command containing `taskfleet run wait` and an `onFailure`-only context notice are not misread.

### Decisions for later review

- **Wait 4/5 is a success notice, not a failure.** A new notification kind would need matching changes across the protocol, renderer, daemon and browser; reusing `success` keeps the message green and the process list neutral. The notice uses the stronger of the sender's `onSuccess` and `onFailure` settings, so default, `onFailure`-only wake, and context delivery all reach; only both `ignore` stays silent. The wait-command match follows the daemon's wait shape, so a chained command that only mentions `taskfleet run wait` stays a failed process.
- **`run_closed` is recognised only in the owner CLI decoder.** The manual-conversation create is the one Habitat call that can receive it (a workspace inside a cancelled run's worktree); the HTTP mapping remains `resource_not_found`. `merge_in_progress` is not in the conversation owner CLI because its End path never touches merge state; worker cancel in the archive branch is where it can arrive.
- **No `handed_over: null` field exists in the released 0.36.0 replies.** The handoff mentioned it, but the release source and captured `run show` carry no such field; handed-over status was already read on main.

## Limits (new replies)

- The Pi-processes patch is proved through the pinned Pi test harness with synthetic commands and a fake Taskfleet wait process; no live Taskfleet worker was run. `run_closed` is proved at the owner decoder, not against a live cancelled creator; `merge_in_progress` is left to the archive branch.
- The separate archive (`--with-children`) work is recorded below on the same issue.

## Archive stops a worker with its children (0.36.0)

- `archiveWorkerWire` carries `started_workers`, the live workers below a worker at any depth (pending/running/blocked, or cancelled with a live supervisor). The contract, examples, CT-057, generated files and UI include it; the dialog tells how many a worker started and that they stop too.
- Ordinary archive cancellations use `taskfleet run cancel <id> --with-children`. The tree reply is the proof: every run must be `stopped` or `already_ended` and proven ended, and any `not_stopped` run becomes a named remaining worker and fails the archive. Branches and worktrees stay. A conversation-owned child is listed once and stopped through its ordinary ancestor rather than cancelled twice. Named helper rounds still use `run interrupt`; the helper stays, its started workers stop with it, and a helper between rounds stays untouched.
- A finished or interrupted worker with a live descendant that is not an idle between-rounds helper stays in the question on retry, so a partial tree stop cannot archive silently past a named remaining worker.
- `archive_worker_children` and its failure message, CLI wording, browser texts in all languages and tests are removed. `issues/archive-stops-workers/result.md` records the update.

### Proof for the archive work

- Full Go daemon package (`scripts/test-focused.sh --area go --go-package ./internal/daemon`, `umask 077`, 1013.294 s including the real-binary test) and `./internal/cli` (52.940 s) passed after the rebase. The focused archive tests cover the tree question, started counts, covered owned child once, partial stop refusal naming the child, retry after a partial stop, helper round children, idle helper below a finished worker, and removal of the old refusal.
- Real released binary proof: `TestArchiveStopsRealTaskfleetWorkerWithChild` with `OH_TEST_TASKFLEET_0360=<released 0.36.0 amd64>` and `OH_TEST_TASKFLEET_SYSTEMD_STUB=<scratch user-manager stub>` launched a real shell root worker that created a real linked child run; the archive refused naming the parent with `started_workers: 1`, then stopped both and verified both runs cancelled and both PIDs gone.
- Contracts (`scripts/test-focused.sh --area contracts`) passed (146 schemas, 236 fixtures, 53 scenarios; all three extra locales report 0 untranslated and 0 changed since English; generated files clean).
- Web fast checks passed (biome, tsc, 331 files, 2901 tests). Browser `archive-workers.spec.ts` passed 20 tests with `OH_BROWSER_WORKERS=2` at 1440/390 px in Finnish/English, including the counted-children question, agreement and notice; screenshots are under `~/.local/state/oh-conductor/shots/taskfleet-0360-pin/`.
- Seen failing before the fixes: removing `--with-children` failed `TestArchiveCancelsAWorkerTogetherWithItsChildren`; the pre-fix helper/retry paths failed the new helper-child and partial-retry tests.
- Independent Claude review: finder `claude-fable-5-2` call `75da7e6887b04b0d959f03b65ba66d26` found five confirmed defects and verifier `claude-opus-5-6` call `aa3b1d7593f147e7868d29d74e9f63f2` confirmed the fixes plus one new must-fix (helper partial-stop retry and idle-helper descendant). All were fixed, focused checks rerun, and receipt `2026-12-25-llm-review-taskfleet-0360-archive-stops-workers` logged and verified for both call IDs.

### Decisions for later review (archive)

- **`started_workers` counts live descendants at every depth.** Pending/running/blocked runs and cancelled runs with a live supervisor count because `--with-children` stops them; handed-over runs with no process do not. A worker the conversation also lists is not counted twice as a separate name or cancelled separately. Alternative: count only direct children, rejected because the tree stops all depths.
- **A tree `not_stopped` run is named as remaining.** The refusal uses Taskfleet's reply list (title, run id, reason) instead of assuming the requested root covered everything; a top-level error or malformed reply leaves the requested worker named. No extra `run show` polling is needed because 0.36.0's tree reply proves each ended run. `merge_in_progress` arrives from worker cancel/tree cancellation, not the conversation End path; a plain refusal code maps to the worker remaining.
- **Working helper children stop after the interrupt; an idle helper stays.** The question counts a working helper's started workers and the archive tree-cancels them after interrupting its round, so the dialog's sentence stays true while the helper itself, session and uncommitted changes remain. A finished worker with only an idle between-rounds helper below archives without touching it. Residual: a worker a helper creates between the question read and the interrupt is not discovered (Taskfleet closes only cancelled creators); low likelihood, noted by the verifier.
- **`context_size` needs no Habitat field.** The UI keeps nothing new about size in this work; the daemon and web decoders accept the additive object and the real fixture guards tolerance.
- **A helper working round still interrupts rather than tree-cancels.** Only an ordinary worker uses `--with-children`; a working helper's round is interrupted with `run interrupt`, its started workers stop, and a between-rounds helper stays.

## Limits (archive)

- Qualification is native amd64 with synthetic homes, two released binaries and a test user-manager stub; no installed host, arm64 hardware or live provider was used.
- The real archive proof uses synthetic shell workers through Taskfleet's real direct launcher and the user-manager stub, not a live model worker; the fake Taskfleet and browser fixtures cover the rest. The issue is left in `testing` for a live check.
