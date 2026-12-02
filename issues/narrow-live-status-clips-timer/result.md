# Result

The working label now yields space with an ellipsis; the elapsed clock cannot
shrink or wrap. The show-work control and editor width limits are unchanged.

## Verification

Tested the working tree carried by this issue's fix commit:

- `OH_WEB_WORKERS=2 ./scripts/test-focused.sh --area web`: passed static checks,
  typecheck and all 2,430 tests. The first run at the default eight workers
  hit timeouts under heavy shared-host load; the bounded rerun passed.
- `./scripts/test-focused.sh --area browser --spec lab-composer-narrow-row.spec.ts`:
  passed. Final spec run through Playwright with `--repeat-each 3`, two workers
  and 0–60 ms response jitter: 9 passed. The desktop cases assert the full clock
  stays inside the narrow column, its content is not clipped, and the show-work
  button stays separate and clickable in both motion modes. The browser clock
  advances through an hour of work. Existing composer geometry and axe checks
  also pass, including the phone case.
- Focused self-review: CSS and geometry assertions only; no session, contract,
  daemon or authority change requiring an independent review.
- `git diff --check`, `issuectl doctor --json` and project-view validation pass.
  The latter first found two existing inline Markdown examples interpreted as
  broken links in `issues/cross-workspace-file-links/result.md`; rephrased those
  examples without changing their meaning.

Synthetic lab screenshot/static HTML pairs, inspected at 1280 px, are outside
git at `/var/tmp/agent-keep/narrow-live-status-clips-timer/1280-reduce.*` and
`1280-no-preference.*` (1440 px pairs alongside). Test logs are in that directory.
No live-server verification or full suite/gate was run; this is synthetic browser
layout evidence, not deployment evidence.

## Decisions for later review

Keep the status mark and truncate the label rather than wrapping the row or
reducing font size. An inline status wrapper lets the ellipsis apply to the
label text while retaining the existing mark. The clock keeps its natural
width, so longer elapsed times also take priority over the label.
