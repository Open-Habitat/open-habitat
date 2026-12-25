# Result: archiving keeps a named helper

## Real Taskfleet check (pinned 0.34.0, commit 9833e8f)

Run against the released 0.34.0 executable in a fresh isolated
`TASKFLEET_HOME`, scratch Git repository and synthetic executable profile, with
no host Taskfleet state or model resolver. A scripted Pi worker let a working
helper run, keep an uncommitted file, and exit on `SIGTERM`.

- `taskfleet run interrupt <id> --wait-exit 5s --output json` on a working
  helper exited 0 and answered `data.outcome: "interrupted"`, `round`,
  `signals: ["SIGTERM"]`, `worker_state: "live"` and `next` saying the worker
  is between rounds. The process was gone. `run show` then reported status
  `pending`, `resident.round_state: "waiting"`,
  `resident.worker_running: false`, `rounds_reported` incremented and
  `last_round.interrupted: true` (open).
- The helper, its worktree and the uncommitted file stayed. `taskfleet run
  message <id>` reported `delivery: "resumed"`, `resumed.round: 2` and launched
  the same recorded session id with a prompt saying the previous round was
  interrupted; a second interrupt then worked the same way.
- With a worker that took 5 s to exit and `--wait-exit 1s`, interrupt exited 1
  and wrote its error envelope to **stderr** (`worker_still_running`, details
  `round_recorded: true`, `signals: ["SIGTERM"]`); `run show` still had
  `round_state: "waiting"` and `worker_running: true` until the process
  exited. Taskfleet's error envelopes are on stderr with stdout empty, which
  the daemon's Taskfleet helper now decodes.
- `run interrupt` on a helper between rounds answered exit 0 with
  `outcome: "between-rounds"`, `worker_state: "exited"`, no signals. A
  naturally finished round report left the helper `status: "pending"`,
  `round_state: "waiting"`, `worker_running: false`.
- Taskfleet source (v0.34.0) also returns `round-reported` when the worker
  reported its own round and is stopping, `interrupt-recorded` on the
  structured transport (not used for Habitat helpers today), and
  `worker_not_active` for a terminal run.

## What changed

- **Daemon worker classification and stop.** A named helper waiting between
  rounds with `worker_running: false` is not unfinished: archive neither names
  nor asks about it and makes no Taskfleet call for it. A named helper working
  on a round is named with its round (one past `rounds_reported`), and agreeing
  calls `taskfleet run interrupt` instead of `run cancel`; `run show` polling or
  interrupt's own success result proves the worker ended. The helper is not
  cancelled and stays between rounds with its session, worktree and uncommitted
  changes. A failed interrupt whose recorded round is waiting with
  `worker_running: true` is still named and interrupted again, never mistaken
  for a between-rounds helper. Ordinary one-off workers and an already-cancelled
  run with a live supervisor still use `run cancel` (and a cancelled helper is
  now represented as round 0 so its notice says stopped, not kept).
- **Taskfleet results.** `taskfleetRunJSON` reads a failed command's JSON error
  envelope from stderr when stdout is empty, so `worker_not_active`,
  `run_not_found` and `worker_still_running` are distinguishable on a real
  host. Terminal runs count as finished; `interrupted` exit 0 is proof the
  worker ended (told exit or Taskfleet's 3 s gone grace); `between-rounds` and
  `round-reported` with `worker_state: "gone"` are finished;
  `round-reported` with a live worker and `interrupt-recorded` wait for
  `run show` to show the worker gone. Interrupt uses an 18 s timeout and
  `--wait-exit 15s` so the worker stage stays inside the 45 s archive reply
  extension beside the 25 s process-stop stage.
- **Web and texts.** `ArchiveProcessDialog` distinguishes working helper rounds
  (round > 0) from ordinary workers and leads with what happens for each
  combination with processes. The notice says a stopped helper round kept the
  helper, session and uncommitted changes, while ordinary workers keep the
  existing stopped-worker text. Finnish, US/UK English, Japanese, Simplified
  and Traditional Chinese process texts, explain-mode text, generated UI
  reference and source hashes are updated.
- **Guide, ADR, CLI and contract.** The Helpers section now says a
  between-rounds helper is left as it is and a working round is interrupted on
  agreement; the ADR's Working worker row notes the helper stays and its
  open-question row notes an interrupted helper's question remains until
  answered or its deadline. CLI flag/help/refusal texts and the archive
  schema descriptions say the same. The changelog has one `[Unreleased]` entry.

## Proof

- **Root cause confirmed before changing it:** `archiveWorkerUnfinished`
  treated every `pending`/`running` resident as unfinished and
  `stopArchiveWorkers` always called `run cancel`.
- **Seen failing before the fix (temporary mutations, then restored):**
  - Removing the between-rounds exclusion made
    `TestArchiveLeavesAHelperWaitingBetweenRoundsAlone` fail with `409
    worker_stop_required` naming the waiting helper.
  - Disabling interrupt selection made
    `TestArchiveInterruptsAWorkingHelperRound` fail because calls showed
    `run cancel` instead of `run interrupt`.
- **Go daemon focused tests** (`scripts/test-focused.sh --area go
  --go-package ./internal/daemon`, umask 077): passed, 1008 s. New/updated
  tests cover leaving a waiting helper alone, wrong/current helper round
  agreement, interrupting a working helper without cancelling it, re-interrupting
  a waiting recorded round whose worker runs, finished meanwhile
  (`between-rounds`, `round-reported`, `round-reported` with gone state,
  `worker_not_active`), interrupt failures (`worker_still_running`, round still
  running), gone worker with no recorded exit, structured `interrupt-recorded`,
  cancelled helper as round 0, and error envelopes written to stderr by the
  fakes.
- **Go CLI focused tests:** passed (52.6 s).
- **Contracts:** passed (146 schemas, 235 fixtures, 53 scenarios); generated
  contracts clean.
- **Web static/unit:** `scripts/test-focused.sh --area web` passed (biome, tsc,
  330 files, 2888 tests); locale staleness report shows 0 untranslated and 0
  changed for ja, zh-CN and zh-TW; `scripts/test-ui-reference.py` and
  `generate-ui-reference.py --check` pass.
- **Browser (`OH_BROWSER_WORKERS=2`)**: `archive-workers.spec.ts` passed all 16
  tests at 1440 and 390 px in Finnish and English, including the new working
  helper question/notice and the waiting helper archived without a question.
  Earlier touched-spec run passed `archive-processes`, `archive-immediate`,
  `helper-archive`, `helper-archive-read-failure` and the pre-fix
  `archive-workers` cases. Screenshots 1440/390 px fi/en are under
  `~/.local/state/oh-conductor/shots/archive-keeps-waiting-helper/`.
- **After rebasing onto main** (including the landed worker-chain changes), the
  daemon package passed again (1007.6 s), as did the CLI package, contracts,
  web static/unit and the 16 `archive-workers` browser tests.
- **Independent review (Claude Fable 5.2, per brief because OpenAI allowance is
  exhausted).** Four sequential `review-quality.py call --role verifier` calls:
  `9178d7a8a59d40aaad91ed4f12f98833`, `958e416613f54a639ae682320cca11fa`,
  `84b2d6ddc6e34012bd2242c4f1878028`, `979b8bb892ce48dbb0fb2b3437feadef`.
  They found and local checks confirmed: no-op interrupt outcomes and terminal
  error codes refused; gone worker without a recorded exit polled forever;
  Taskfleet error envelopes on stderr not decoded; structured
  `interrupt-recorded` refused; interrupt timeout over the reply budget;
  cancelled helper using kept wording; `round-reported` with gone state
  polling; missing `interrupt_recorded` test and a stray test case; a stale
  explain-mode sentence; and an ADR open-question row that overstated closing.
  All were fixed with tests or text except the low-confidence structured
  shortcut noted below. Receipt
  `2026-12-25-llm-review-archive-keeps-waiting-helper` is verified logged for
  all four call IDs.

## Limits and decisions for later review

- **Proof is Taskfleet's interrupt result, not a terminal status.** Taskfleet
  leaves an interrupted helper `pending` and waiting; exit 0 `interrupted` is
  returned only after a told exit or a provably gone process after its 3 s
  grace. The daemon therefore does not require `run show` to have a recorded
  exit after `interrupted` (it may stay `worker_running: true` when the shim was
  lost), while `round-reported` and structured `interrupt-recorded` still wait
  for `run show` to show the worker gone. Alternative: always poll `run show`;
  rejected because it would make a lost-shim helper unarchivable forever.
- **Between rounds means nothing runs.** The check requires the valid resident
  view, pending/running status, non-working round state and
  `worker_running: false`. A recorded interrupted round whose worker is still
  exiting keeps `worker_running: true` and is asked about and interrupted
  again. Alternative: trust round state alone; rejected because a failed
  interrupt records `waiting` before the worker exits.
- **Timeout values.** 18 s interrupt timeout with `--wait-exit 15s` fits the
  25 s process stop plus 18 s under the 45 s reply extension; a worker that
  does not exit is refused with `worker_still_running` and the retry signals it
  again. Worst case with both a very slow process stop and a slow worker can
  still approach or pass the reply extension, as it already could with the
  15 s cancel.
- **Stderr decoding is shared.** `taskfleetRunJSON` now falls back to stderr
  when a failed command has empty stdout, which also makes existing cancel and
  listing `run_not_found`/terminal branches work on a real Taskfleet. The
  fake Taskfleet error branches now write to stderr to keep that path tested.
- **Structured transport residual (unresolved, low).** The `round-reported`
  plus `worker_state: "gone"` shortcut was added for the terminal lost-shim
  case. On the structured transport `worker_running` becomes false only when
  the owner is contained, while `worker_state` is pid-based; if both were
  observed together during draining, the archive could commit before
  containment. Habitat does not enable structured helpers today (its resolved
  Pi worker launch is terminal transport), so this was left as recorded risk
  rather than adding transport inspection machinery.
- **Interrupted helper's open question stays open.** Taskfleet interrupt does
  not close an open `node ask`; the ADR row now says it remains until answered
  or its deadline, like other non-cancel endings. No new closing path was built.
- **Round number is the browser's helper discriminator.** Positive round means
  an interrupted helper round; zero means a stopped ordinary worker (including
  a cancelled helper whose supervisor still lives). The contract descriptions
  state this; a separate wire kind was not added to keep the landed contract
  shape unchanged.
- **No live installation trial.** All Taskfleet behaviour was proven with the
  pinned real 0.34.0 executable in an isolated home and scratch repository;
  product paths were proven with daemon and browser fixtures. Left in
  `testing` for a live check.
