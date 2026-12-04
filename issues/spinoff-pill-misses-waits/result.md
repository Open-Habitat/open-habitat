# Spinoff pill: waits found, the run list was unreadable

## Cause

The waits were never missed. On the reporting installation the companion
listed every `taskfleet run wait <id> --output json --check-in 30m` with
`wakes_agent: true` and its run id, after the idle restart too. What failed was
the run list. Taskfleet keeps every run it has ever made, and on that host
`taskfleet run list --output json` had grown to about 4.2 MB (about 2,000
runs, around 2 KiB each). The daemon's Taskfleet reader (`taskfleetRead`)
cut every answer off at 4 MiB, and so did the companion's `execFile`
`maxBuffer`. Past that size every list read failed:

- `/api/v1/agents/{id}/spinoffs` answered `availability: "unavailable"` with no
  runs.
- The pill then built its marks from the waits alone (`waitOnly` in
  `backgroundFacts`) and gave each run the state `unknown`. `WorkerMark` draws
  `unknown` as the dashed, muted ring whether or not the run is waited, so
  three waited workers looked like "nobody waits". `data-waited` was already
  `3`.
- Everything else that reads the list (rail Taskfleet facts, wakes, rest
  reports, worker attention, workspace checks, the companion's
  catch-up/reminder) quietly went "unavailable" on that host as well.

The Pi restart had nothing to do with it. It happened before the list crossed
the bound.

While this work was under way, main gained `listParentRuns` from the
helper-archive fix. It found the same bound and scoped the per-conversation
reads (the spinoffs route, worker work facts, rest catch-up) with
`--creator-session`. That alone makes the pill's run list readable again. The
readers that need every run were still past the bound.

## Fix

- `internal/daemon/spinoffs_linux.go`: Taskfleet answers are now bounded by
  `taskfleetReadLimit` = 64 MiB. The bound is still there to stop a runaway
  reply, but it no longer limits how much history an account can have. This
  covers the whole-home readers that `listParentRuns` does not reach: rail
  facts, wakes, worktree and workspace checks, conversation lists and run
  takeover.
- `internal/daemon/process-extension.mjs`: the companion's `taskfleet()` uses
  the same bound.
- `web/src/components/BackgroundStrip.tsx`: when the list could not be read,
  a waited run keeps the state the daemon read for its wait (`process.spinoff`
  comes from `run show`, which stays small). The pill therefore draws the
  waited working mark, not a dashed ring of unknown state. I also corrected
  the header comment, which still said a dashed ring meant "nobody waits".

Opening the pill works in this state. The new browser spec clicks the pill,
gets `aria-expanded=true`, and finds the three rows in the panel, each with
`data-waited=true`. The click path itself was not changed. On main the spec
fails earlier, at the mark assertion (0 waited working marks of 3), so the
click step is not reached there.

## Verification

All synthetic. Under `umask 077`, bounded timeouts and the scratch lease:

- **Reproductions that fail on main:**
  - `TestSpinoffsReadALongTaskfleetHistory`: a fake Taskfleet with 4,001 runs
    (more than 4 MiB pretty) and one live worker of the parent. On main the
    whole-home list read failed (`ok=false`). With the fix, both the
    whole-home read and the spinoffs route are `available`, and the worker is
    listed. The fake gives every list call the whole history, including the
    scoped one.
  - Vitest "keeps the wait's own run state when the run list could not be
    read": three waits with `--output json --check-in 30m`, no listed runs.
    On main the state was `unknown`. With the fix it is `working` and waited.
  - Browser `spinoffs.spec.ts` "waits on runs the unread list misses keep the
    wait mark, and the pill opens": on main it got 0 of 3 waited working
    marks. With the fix it passes (`OH_BROWSER_WORKERS=2`, 1 passed).
- **Extra flags and restart coverage:** the shared wait grammar table now has
  the reported `--output json --check-in 30m` shape. A companion test, "a wait
  started after a Pi restart wakes the agent and names its run", covers a
  branch that holds an earlier Pi's start results, including a reused process
  id and a cut-off wait. It passes on main as well; it pins behaviour that was
  already right.
- `./scripts/test-focused.sh --area web`: 283 files / 2,439 tests passed.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon` (race
  detector, including the companion's node tests): `ok` in 849 s.
- `git diff --check`, `issuectl doctor` and
  `scripts/validate-project-view.py` passed.

Evidence (the reporter's screenshot copy) is outside the repository at
`/var/tmp/agent-keep/spinoff-pill-misses-waits/`.

### Review

I did a focused self-review, because the diff is small: one constant raised in
two places and one derived value in the browser. No session protocol, contract,
daemon state or authorization boundary changed. Taskfleet runs as the mapped
user over that user's own records, so a larger bound gives no other user any
reach. The snapshot's list is still cached by its manifest stamp. No
independent model review was run.

No full browser suite, clean gate or installed-host check was run.

## Decisions for later review

- **Raise the bound for the whole-home readers.** The per-conversation reads
  are already narrowed on main. The rest (rail facts, wakes) need every run,
  so narrowing them is not possible. 64 MiB covers roughly 30,000 runs at
  today's size. For long-term growth, Taskfleet retention or a lighter list
  shape would do better; that is proposed separately.
- **A waited run of truly unknown state still draws the dashed mark.**
  `workerMark("unknown", waited)` stays `unknown`. Drawing it as `awaited`
  would hide a run whose supervisor Taskfleet doubts. The fix only stops the
  browser from inventing `unknown` when the daemon did read the run's state.
