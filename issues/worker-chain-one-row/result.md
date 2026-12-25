# Result: a handed-over worker and its successor show as one piece of work

The worker chain is implemented behind the default-off experiment
`worker-chain-row`, with the daemon, contracts, browser and agent guide
agreeing on one chain row. **This branch is unfinished and handed over before
the independent review and the full Go suite completed.**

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
  with no successor, and the opening names its run ids. `agent run update`
  expands a requested run to its whole chain.
- Browser: one Workers-panel row per chain saying which worker is on the job
  (for example `2. workeri`), with the active worker's state, wait, attention
  and time; opened, the worker view lists every worker and the message each
  left. The pill, archive traces, helper archive reads, workspace worktree
  owner and process/wait labels use the same chain facts.
- Default-off experiment card and settings search row in Finnish, US/UK
  English, zh-CN, zh-TW and ja. Changelog under `[Unreleased]`.

## Proof

- Real Taskfleet binary built from the read-only public checkout into scratch
  `/var/tmp/agent-scratch/worker-chain-k6z8l6/target/debug/taskfleet`, used to
  produce real three-worker chain replies (`handed-over` → `failed` middle →
  active successor) in `/var/tmp/agent-scratch/worker-chain-k6z8l6/realchain4`;
  sanitised raw replies are committed at
  `internal/daemon/testdata/worker-chain/{list,show-1,show-2,show-3}.json`.
- A temporary end-to-end daemon proof against that real Taskfleet state and
  binary passed (`serveSpinoffs` returned three chain rows, active state
  working, middle failed suppressed, counts one working, handoff selected all
  three workers, selecting the first worker returned the whole chain); the
  temporary test file was removed before commit.
- Web fixture `contracts/v1/examples/spinoffs-chain.json` is parsed and used
  by unit tests; Playwright `worker-chain.spec.ts` passed 2 tests (fi and
  English-gb) at 1440 and 390 px. Screenshots are under
  `~/.local/state/oh-conductor/shots/worker-chain-one-row/` (closed/opened row,
  fi/en, 1440/390).
- Focused Go checks for chain logic, handoff/takeover, workspace owner, process
  wait display, shared catch-up table, existing spinoff/takeover/worktree tests
  and `internal/cli` passed. Contracts check passed; web lint and typecheck
  passed; focused web unit tests passed. The full `internal/daemon` package run
  was terminated by the outer timeout without a result. One full web unit run
  hit the known slow parallel timeout in `SpinoffConversation.test.tsx`; that
  test passes alone.

## Limits / unfinished

- Independent Claude review of the final diff was required and was not run.
- Full `internal/daemon` package suite and full Playwright suite were not
  completed.
- Rebase expected with `archive-stops-workers` in `run_owners_linux.go` and
  `spinoffs_linux.go`; archive transaction was not touched.
- Catch-up recognition of `handed-over` is unconditional in the companion and
  daemon so both shared-table readers agree; UI chain display and daemon chain
  exposure/handoff/workspace/count rules are gated by `worker-chain-row`.

## Decisions for later review

- **New wire state `handed_over` rather than overloading `waiting_parent`.**
  It keeps a handed-over worker distinct from one waiting for its parent, and
  lets every surface say "waiting for a successor" without changing old rows.
- **Rows stay per native run on the wire; the browser groups chains.** This
  keeps older consumers and fixtures valid and lets opening a chain resolve
  the active worker while still listing every member and message. Daemon
  keeps every member of a visible chain in the `/spinoffs` read.
- **Handed-over without a successor counts in `spinoffs_idle`.** It is waiting
  for its agent/successor, stays in the person's queue, and is not shown as
  working, failed, done or unmerged.
- **Feature off omits chain fields and maps `handed-over` to unknown state.**
  Today's display is preserved exactly for a new Taskfleet until the experiment
  is enabled.
