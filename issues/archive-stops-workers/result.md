# Result: archiving stops the conversation's unfinished workers

## Real Taskfleet check (pinned 0.34.0)

Run against the published 0.34.0 executable in a fresh `TASKFLEET_HOME` and
scratch Git repository, with no host Taskfleet state or model resolver:

- `run cancel` ended the worker process, waited for its confirmed exit, kept
  the branch with a commit and an uncommitted file, and returned
  `cancelled_nodes` with exit 0. It records `worker_stop_failed` when the
  recorded agent cannot be stopped; the JSON itself has no separate proof
  field, so Habitat additionally reads `run show` and requires the run to be
  terminal before the archive commits.
- A named helper waiting between rounds was cancelled and its run became
  `cancelled`, preserving branch and worktree (`resident.round_state` stayed
  `waiting` on the ended run).
- A worker blocked in `taskfleet node ask` was cancelled, its ask record
  closed as `cancelled` with `cancel_reason: node.report`, and its ask process
  was gone.
- A worker paused in an active `run merge` (slow Git wrapper around rebase)
  was cancelled without refusal: the node and run became `cancelled`, the
  terminal report cleared `pending_merge`, the source stayed at its old
  commit, and the branch/worktree stayed preserved. Cancel does not wait for
  a merge transaction or undo a source ref move that already happened.
- **Cancel does not end runs the worker started.** A child created from the
  worker's worktree (`created_by_run_id` = worker) stayed `pending` and its
  process stayed alive after the parent cancel. Per ADR 0052, Habitat therefore
  refuses such a conversation with the driver named and does not walk the run
  tree itself.

**Taskfleet need (report item):** `run cancel` should cancel live descendant
runs (`created_by_run_id` / `parent_run_id`) with their driver, or the cancel
reply should list live child runs so callers can act without guessing; the
pinned 0.34.0 does neither. The cancel JSON could also carry an explicit
stopped-ended proof instead of leaving callers to infer it from exit status
and a follow-up `run show`.

## Later change: the pinned 0.36.0 tree cancellation

Taskfleet 0.36.0 answers that need with `run cancel --with-children`: the reply
names every run in the tree by title and outcome (`stopped`, `already_ended` or
`not_stopped` with a reason), exits non-zero while any run is `not_stopped`,
and proves the ended ones. Habitat now uses it for ordinary workers:

- The question carries `started_workers`: the number of live workers below
  each worker at any depth, because those are what stop with it. A worker the
  conversation also lists itself is named once in the list and is stopped
  through its ordinary ancestor rather than cancelled twice.
- Agreeing cancels an ordinary worker with `--with-children`; the tree reply
  is the proof. When Taskfleet reports any `not_stopped` run the archive does
  not go through and the refusal names those still running. Branches and
  worktrees remain as before.
- The `archive_worker_children` refusal, its failure message, CLI wording,
  browser text in all languages and tests are removed. A named helper's
  working round is still interrupted with `run interrupt` and the helper stays;
  the workers it started stop with it, and a failed interrupt names both. A
  helper between rounds stays untouched.
- A partial tree stop keeps asking: when a finished or already interrupted
  worker still has a live descendant that is not an idle between-rounds
  helper, the next archive attempt names the worker again and cancels its
  tree, so a retry cannot pass silently past a named remaining worker.
- Pinned real-binary proof: `TestArchiveStopsRealTaskfleetWorkerWithChild`
  launches a real shell worker with the released 0.36.0 binary, that worker
  creates a real child run from its worktree, and the archive refuses with the
  parent's `started_workers: 1`, then stops both and verifies both cancelled
  and both worker PIDs gone.
- Independent Claude review for this change: finder `claude-fable-5-2` call
  `75da7e6887b04b0d959f03b65ba66d26` and verifier `claude-opus-5-6` call
  `aa3b1d7593f147e7868d29d74e9f63f2` found the helper/retry and wait-match gaps;
  all were fixed, and receipt
  `2026-12-25-llm-review-taskfleet-0360-archive-stops-workers` logged both
  calls.

## What changed

- **Contracts.** `conversation-archive.schema.json` adds worker instances
  (`run_id`, title, helper round), `stop_workers`, `skip_workers`, reply
  `stopped_workers` / `workers_skipped`, and refusal worker lists. Examples,
  scenario CT-057, negative checks and generated fingerprints are updated.
- **Daemon transaction.** Ordinary archive reads unfinished owned Taskfleet
  workers before stopping anything: only runs whose readable ownership record
  or creator session gives the conversation and whose status is pending,
  running or blocked (`Landed` is excluded). Finished/merged runs and another
  conversation's runs are never named or touched. A readable `run-owners.json`
  is read explicitly and never bypassed with creator fallback after a read
  error; unreadable workers state refuses with `worker_state_unknown` unless
  `skip_workers` is set. A worker with live child runs states its
  `started_workers` count and stops with them through `--with-children`. The
  combined process/worker preflight returns one refusal carrying both lists
  (`process_stop_required` if processes need agreement, otherwise
  `worker_stop_required`), so the existing dialog asks once. Agreeing stops
  processes, then cancels each agreed ordinary worker with `taskfleet run
  cancel --with-children` and reads every run in the reply as proof, and only
  then stops Pi and commits. A worker
  that finished meanwhile is omitted and is not an error; a stop that cannot
  be proven returns `archive_worker_stop_failed` with stopped and remaining
  lists and leaves the conversation active. The reply records stopped workers
  by title, and the existing agent catch-up reports the cancelled run by its
  title at the next start. Handoff archives skip this worker stop and keep
  moving workers as before. A `skip_workers` archive stops no worker and
  replies `workers_skipped`.
- **Fast plain archive.** The daemon reuses its cached Taskfleet listing when
  the Taskfleet record stamp is unchanged and no owned worker is in it, so a
  plain archive invokes no Taskfleet listing. The takeover record is still
  read, and a server without Taskfleet skips all worker handling.
- **Workspace route and CLI.** The workspace archive route carries the same
  worker fields. `open-habitat agent conversation update` adds repeatable
  `--stop-worker RUN_ID:ROUND` and the explicit `--skip-workers` way past
  unreadable state, with refusal wording and details propagation.
- **Browser.** `ArchiveProcessDialog` lists processes and workers in the one
  question, states worker work stays in its branch, and has an unreadable
  state mode with *Arkistoi silti*. The notice names stopped workers by title,
  says Restore does not start them, and says when no worker was stopped.
  Finnish, US/UK English, Japanese, Simplified and Traditional Chinese texts
  and explain/source records are complete.
- **Handoff line (separate commit).** `oh-handoff-process-stop` is now an
  agent-only custom message (`display: false`), removing the English
  extension card from the source history; the handoff card still names what
  stopped. The browser fake and handoff spec assert no extension line appears.

## Proof

- Go daemon focused tests (through `scripts/test-focused.sh --area go
  --go-package ./internal/daemon` under `umask 077`): passed twice, including
  after the review fixes (1014 s). New tests cover worker
  question/confirmation by title, combined process+worker refusal, agreement
  with no daemon session, helper waiting between rounds and working round
  identity, finished/foreign runs untouched, takeover record override,
  unreadable Taskfleet/owner record and warnings and skip, failed-cancel
  retry convergence, driver refusal, cancel failure/still-running refusal,
  worker agreement when Pi is already stopped, takeover refused while the
  previous owner is archiving, cached plain archive without listing, and
  latency measurements. Real Go check script run result is in the run report.
- **Seen failing before the fix:** with worker preflight disabled in
  `archive_linux.go`, `TestArchiveAsksForAndStopsAnOwnedWorkerByTitle` failed:
  `unagreed worker archive: 200 {"archive":"archived"...}` instead of the
  required `worker_stop_required` refusal. Restored the code before the final
  run.
- **Independent review (Claude, per brief).** Finder `claude-fable-5-2` call
  `d1f03dd8e6124f97a8ef4e70e5b38772` found five confirmed defects: agreement
  unchecked when the daemon held no session; a failed cancel's cancelled run
  forgotten on retry; Taskfleet listing warnings treated as empty; takeover
  during the archive stop window cancelling another conversation's worker;
  and sequential cancel deadlines exceeding the reply. All five were fixed in
  `fix(daemon): close archive worker review findings` with local tests. Its
  Finnish wording suggestion was not applied because the brief requires the
  exact phrase "Avustajien tilaa ei saatu luettua"; the CLI wording now points
  at the exact worker details. Verifier `claude-opus-5-6` call
  `baf1df75683f408da6450780f77ce602` confirmed all five fixes with no must-fix
  finding and noted the narrow residual below. Receipt
  `2026-12-25-llm-review-archive-stops-workers` logged for both call IDs.
- Companion Node tests: `catch-up.test.mjs` (17 passed, including the new
  cancelled-worker title catch-up test) and conversation-handoff tests (3
  passed with `display: false`).
- Contracts: passed (146 schemas, 235 fixtures, 53 scenarios); generated
  packages check clean; locale staleness report is zero changed/untranslated.
- Web static/unit: `scripts/test-web-fast.sh` passed (biome, tsc, 330 files,
  2887 tests including new worker contract/notice/refusal tests).
- Browser with `OH_BROWSER_WORKERS=2`: `archive-workers.spec.ts` 8 passed at
  1440 and 390 px in Finnish and English (combined question, cancel,
  agreement, notice; unreadable state with *Arkistoi silti* and skipped
  notice). Regression specs passed: `archive-processes`,
  `archive-immediate`, `helper-archive`, `helper-archive-read-failure`,
  `conversation-handoff` (23), plus archive succession/restore/refusal,
  `rail-place-toggle` and `scheduled-wake` (27). Screenshots at 1440/390 px
  in Finnish and English are under
  `~/.local/state/oh-conductor/shots/archive-stops-workers/`.
- **Plain archive latency:** five runs each in the held-Pi harness, median
  archive handler time with no Taskfleet `6.7-9.1 ms` and with installed
  Taskfleet, cached empty inventory, no listing `6.0-9.7 ms` (median about
  `8 ms` each); the cached path called no `run list`. Without the cache the
  daemon would invoke Taskfleet's listing (measured elsewhere on the project
  at about 0.1 s on a test server and up to 0.9 s with a thousand runs).

## Limits and decisions for later review

- **Helper waiting between rounds stays.** The earlier 0.34 observation above
  still shows what cancel did to a helper; the archive now leaves a named
  helper waiting between rounds untouched, while a working helper's round is
  interrupted and the workers it started stop with it.
- **Round identity.** Agreement carries `run_id` and `round` (a working named
  helper's upcoming round is `rounds_reported + 1`; between rounds it is
  `rounds_reported`; ordinary workers 0). Alternative: run id alone. Chosen
  so a helper resumed into a new round after the question is asked about
  again rather than stopped on stale consent.
- **Worker tree stop (0.36.0).** A live child relation is any non-terminal
  run below the worker at any depth by `created_by_run_id` or
  `parent_run_id`; `started_workers` counts all live descendants, including
  ones this conversation does not list itself. The archive stops through
  `run cancel --with-children` and refuses when any reply run is `not_stopped`,
  naming those still running. A working helper's direct live children are
  tree-cancelled after its round is interrupted; a finished or interrupted
  worker with a live non-idle descendant stays in the question on retry.
  Alternative: refuse helper drivers as with 0.34.0, rejected now that the
  tree stops them and reports proof.
- **`skip_workers` is an explicit force.** The browser offers it only in the
  unreadable-state dialog; a process question afterwards carries the flag.
  The agent CLI has `--skip-workers`, usable for an explicit archive without
  worker stop. Alternative: restrict the flag to unknown state only. Chosen
  as the same way past for both callers and matches "archives without
  stopping any worker and says so".
- **Cancel proof is the tree reply.** Taskfleet's 0.36.0 tree reply carries
  each run's outcome and `proven_ended`; Habitat requires every run it lists
  to be `stopped` or `already_ended` and proven ended, and names any
  `not_stopped` run in the refusal. A top-level error or malformed reply
  leaves the requested worker remaining. Alternative: trust exit 0 alone; not
  enough to say "stopped" was shown, not assumed.
- **Merge in flight.** Taskfleet 0.36.0 refuses cancel with
  `merge_in_progress` while a merge transaction is pending; the tree reply
  reports it as `not_stopped` with that reason, and a plain refusal code maps
  to the worker remaining. Taskfleet 0.34.0's observed behaviour (cancel during
  an active merge succeeded) is historical. If a source ref already moved,
  Habitat does not revert it.
- **Fast path trusts stamped cache, not browser counts.** The cache stamp
  covers run owners, manifests, nodes and the Taskfleet binary; plain archive
  still refuses when the owner record is unreadable. Alternative: always list
  Taskfleet; rejected for plain-archive latency.
- **Failed-cancel retry gap if the supervisor is already gone.** A cancelled
  run is treated as unfinished on retry while its supervisor is alive, and a
  finished worker with a live non-idle descendant stays in the question so the
  tree is retried. If a failed cancel's supervisor had already exited and no
  live descendant remains, Habitat keeps no separate failed-stop memory across
  that case; the person already saw one `archive_worker_stop_failed` refusal.
- **Taskfleet warnings refuse plain archives too.** A listing with warnings
  may hide any owned worker, so the archive refuses with `worker_state_unknown`
  and offers *Arkistoi silti*; one persistent warning about an old unrelated
  run would therefore make ordinary archives ask until the Taskfleet state is
  clean. Chosen to match the brief's refusal rule and existing handoff
  behaviour.
- **No live installation trial.** All behaviour is proven with the pinned real
  Taskfleet in a scratch home and repository for the cancel findings, plus
  daemon/browser fixtures for the product path; left in `testing` for a live
  check.
