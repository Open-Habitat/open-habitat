# Result

Implemented automatic queueing in `scripts/test-focused.sh`. Waiting runs identify
the blocking checkout and area, print their remaining wait budget, and exit 124
if it expires. No process polling or pid-file recovery is needed. Go retains its
short, private TMPDIR and cleanup behavior.

## Decisions for later review

- **Checkout plus area resource locks:** every focused invocation takes its
  checkout's Git-directory lock. Go additionally takes one host-wide Go lock.
  Browser commands, including named specs and tags, use the existing host-wide
  browser-suite lock. Checkout-only locking would leave cross-worktree CPU/port
  contention; one global lock for every area would unnecessarily block cheap
  web/contract work. Go and browser may still overlap across different checkouts,
  as they do in the clean gate. Direct Go and the gate's Go phase are not covered
  by the focused-run lock.
- **Bounded acquisition:** default 1200 seconds per acquisition phase, overridable
  with finite positive `OH_TEST_LOCK_TIMEOUT`. Checkout and Go acquisition share
  one deadline; browser acquisition has its own budget. This also bounds gate
  and stress browser-lock waits. Chose explicit expiry over indefinite waiting;
  it is not an execution deadline or a FIFO fairness guarantee.
- **Lock lifetime:** the wrapper passes descriptors to the run shell; that shell
  keeps them until its foreground body finishes but closes them in the body
  before tests launch. This survives loss of the wrapper without letting leaked
  test descendants hold the queue indefinitely. Killing the wrapper and run shell
  together while selectively leaving test descendants alive is not guaranteed
  to preserve serialization.
- **Review:** focused self-review plus one targeted independent reviewer
  (`claude-fable-5-2`, with a follow-up). No runtime sessions, contract, daemon
  state or authorization boundary changed, so a product-boundary review was not
  needed. Confirmed fixture-copy, lock-isolation, cancellation and descriptor
  lifetime findings were fixed. Queue fairness and the chosen timeout are
  deliberate policy, not additional defects.

- **Closing status:** use `done`, not the brief's requested `fixed`: issuectl
  rejects `fixed` for an improvement (it is bug-only). Preserve the issue's
  existing type rather than relabel it solely to bypass that rule.

All choices above were made autonomously under the unattended brief; no parent
answer was required.

## Verification

Implementation revision: `3ab3254f3` (revalidated after rebasing onto integrated main).
Under `umask 077`, private scratch and the scratch lease:

- `timeout 120 python3 scripts/test-test-focused.py`: 19 tests pass. Real kernel
  locks and subprocesses prove concurrent areas serialize, waiters name the
  holder, host locks expire without launching tests, stale descriptions do not
  block, wrapper death preserves the live run's lock, HUP waits for child cleanup,
  and detached fixtures cannot retain queue locks. Fake Go/npx avoid heavy tests.
  Existing checks still prove Go TMPDIR length/cleanup and command selection.
- `timeout 120 python3 scripts/test-ui-reference.py`: 3 tests pass, including the
  copied focused-web entrypoint and its new helper dependencies.
- `bash -n scripts/test-focused.sh scripts/test-focused-run.sh`: pass.
- `timeout 60 python3 scripts/validate-project-view.py`: pass. Its first run found
  two pre-existing inline Markdown fixture examples treated as broken links;
  these were restated without link syntax in the other issue's result. Main
  acquired the same correction before merge, so the redundant worker commit
  was dropped during rebase.
- `timeout 60 issuectl doctor --json` and `git diff --check`: pass.

No whole browser suite, clean gate, live installation, or real Go race suite was
run: this change concerns runner orchestration, exercised through the real shell
entrypoint with synthetic test commands. No browser specs or product UI changed.
