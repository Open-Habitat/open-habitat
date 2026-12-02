# Result

The shared browser host fixture removes `TMUX` and `TMUX_PANE` from the
spawned host's environment, after applying fixture overrides. Its descendants
therefore address their own synthetic tmux server rather than inheriting the
caller's terminal identity. The terminal spec deliberately supplies poisoned
values to keep exercising this boundary even outside tmux.

## Validation

Based on `d1c177c79`, with this commit's fixture/spec changes, under umask 077:

- `TMUX=/nonexistent/synthetic-caller,1234,0 TMUX_PANE=%987
  OH_BROWSER_WORKERS=2 OH_PORT_BASE=15400 ./scripts/test-focused.sh
  --area browser --spec browser-terminal.spec.ts`: all 6 passed after
  installing the missing pinned Pi SDK fixture dependencies. Initial attempt
  correctly refused the missing dependency; no tests ran on that attempt.
- After adding permanent poisoned fixture inputs: from `web/`, with those same
  environment values and `OH_REPLY_DELAY_MS=60`, `npx playwright test
  tests/browser-terminal.spec.ts --repeat-each 3`: all 18 passed, including
  selection at panel edges after disabling tmux mouse reporting. Bounded by
  `timeout 600`, with private scratch and its shared lease.
- `./scripts/test-focused.sh --area web`: passed static checks and all
  2,430 tests across 282 files.
- `npx biome check tests/worker-host.ts tests/browser-terminal.spec.ts`:
  passed from `web/`.
- `bash scripts/issue-doctor.sh` and `git diff --check`: passed.

Console evidence is under `/var/tmp/agent-keep/gate-doctor-future-date-utc/`
(`browser.log`, `browser-repeat.log`, `web.log`, `doctor.json`). These are
synthetic same-UID browser tests, not live-host or distinct-UID evidence.
The full browser suite and clean gate were intentionally not run.

Focused self-review: the only executable change is in test process setup;
no product terminal, session, daemon state, contract or authorization code
changed. The fixture retains all other environment fields and drops tmux
identity after overrides, covering ordinary and lab hosts alike.

## Decisions for later review

Clear both variables at the shared browser-host spawn rather than requiring
operators to unset them or modifying product session behavior. This is the
common entry for the spec from both the gate and standalone Playwright, and
keeps the isolation rule nearest the synthetic host it protects. No independent
model review was needed for this narrowly scoped test-only change.
