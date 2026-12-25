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
- The issue remains `in-progress` for the separate archive (`--with-children`) work landing beside this branch.
