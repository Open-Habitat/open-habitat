# Result: a handed-over worker and its successor show as one piece of work

The worker chain is now part of the product without an experiment switch:
Taskfleet's optional continuation fields drive one row per chain, and an
unknown status word still reads as unknown. The behaviour was agreed with the
maintainer, so there is no default-off switch.

## What changed

- Daemon reads Taskfleet's optional `status` (`handed-over`),
  `predecessor_run_id`, `successor_run_id`, `landed_method` and
  `report.handoff_message`. Chain state, waits, attention, time, workspace
  owner, catch-up, wait display, handoff and `agent run update` take the chain's
  active worker. A crashed middle worker stops alarming once a successor works;
  a handed-over worker without a successor reads as waiting and keeps the
  conversation counted. Older Taskfleet replies and unknown status words keep
  today's behaviour.
- Conversation handoff moves the whole chain, including a handed-over worker
  with no successor, and the opening names the run ids. `agent run update`
  expands a requested run to its whole chain.
- Archiving names a handed-over worker without a successor as unfinished work;
  it has no process to stop, so archive tolerates Taskfleet refusing the cancel
  as already terminal while a handed-over worker with a successor is untouched.
- Browser: one Workers-panel row per chain saying which worker is on the job
  (for example `2. workeri`), with the active worker's state, wait, attention
  and time. Opened, the earlier workers and the message each left appear
  before the active worker's transcript; the active worker is listed only when
  it left a message. The pill, archive traces, helper archive reads, workspace
  worktree owner and process/wait labels use the same chain facts.
- The short agent guidance for `handed-over` and `taskfleet run create
  --continue-from` lives in the host worker section; the separate context file
  and the `worker-chain-row` experiment catalog, Settings card, index row and
  translations are gone.
- Chains are followed to three workers, and chain completion stops at three
  workers and the 20-row limit instead of spending the read deadline on serial
  `run show` calls or growing the list beyond twenty rows.
- Changelog entry under `[Unreleased]`.

## Proof

- Real Taskfleet binary built from the read-only public checkout into scratch
  `/var/tmp/agent-scratch/worker-chain-k6z8l6/target/debug/taskfleet` produced
  real three-worker chain replies (`handed-over` -> `failed` middle -> active
  successor); sanitised raw replies are committed at
  `internal/daemon/testdata/worker-chain/{list,show-1,show-2,show-3}.json` and
  drive `TestRealTaskfleetChainRepliesDriveTheDaemon`.
- Tests for the three-worker bound were seen to fail with the bound reverted:
  row-limit chain expansion, long-chain skip, and process wait follow-up all
  failed against the old unbounded loops, and pass with the bound.
- Post-rebase full daemon package with race detector passed:
  `scripts/test-focused.sh --area go --go-package ./internal/daemon`
  (1026.7s before the archive rebase; final post-rebase run recorded below).
- `internal/cli` focused Go tests passed. Contracts generation and validation
  passed. Web check, typecheck and full unit suite passed (331 files, 2896
  tests). Browser specs touching workers, archive and processes passed:
  `worker-chain`, `worker-panel`, `worker-view`, `spinoffs`, `process-tray`,
  `archive-workers`, `archive-processes`, `helper-archive`, `named-workers`,
  `worker-badges` (38 tests).
- Screenshots are under
  `~/.local/state/oh-conductor/shots/worker-chain-one-row/` (closed and opened
  row, fi/en, 1440/390), refreshed after moving earlier messages before the
  transcript.

## Limits

- Taskfleet's release that carries the continuation fields is not yet pinned;
  this lands with the code ready for it.
- A chain longer than three workers is bounded: earlier members beyond the
  bound are not expanded in a list read and process wait display stops at the
  third worker. This is deliberate and rare.
- The archive follow-up `archive-keeps-waiting-helper` may change how named
  helpers between rounds are named or stopped; the handed-over cases here are
  independent.

## Decisions for later review

- **No experiment switch.** The maintainer agreed the behaviour itself, and an
  off switch would make a normal handed-over worker read as unknown. Older
  Taskfleet omits the optional fields and behaves exactly as before.
- **New wire state `handed_over` rather than overloading `waiting_parent`.**
  It keeps a handed-over worker distinct from one waiting for its parent, and
  every surface can say "waiting for a successor" without changing old rows.
- **Rows stay per native run on the wire; the browser groups chains.** This
  keeps older consumers and fixtures valid and lets opening a chain resolve
  the active worker while still listing every member.
- **Handed-over without a successor counts in `spinoffs_idle`.** It is waiting
  for its agent/successor, stays in the person's queue, and is not shown as
  working, failed, done or unmerged.
- **Bound at three workers.** A chain longer than three is rare; a plain bound
  avoids concurrent `run show` machinery and keeps the read inside its
  deadline and row limit.
