# Result

The check now waits for the history read that status reconciliation starts or
joins. It no longer declares completion while that read is still pending.
Repeated checks retain the existing checking indicator and update the completion
time; the existing delivery reconciliation removes the warning when history
contains the message, or enables sending again after an undelivered receipt.

## Cause and version comparison

Inspected `v0.1.9` and base `7249c2343` with `git show` and the current sources.

- The button calls `runRecheck` in `web/src/app/BrowserConversation.tsx`.
  `useConversation.refresh(true, true)` reads
  `GET /api/v1/conversations/<uuid>/status`, requests `?continuation=true` if
  control is uncertain, and reads `/receipt?command_id=...` when the status
  does not account for this tab's send. It then reconnects native history.
- `ConversationController.observe` and `readReceipt` in
  `internal/daemon/conversation_linux.go` return status and the command receipt.
  Status's native-file metadata is only a change hint, not evidence of the
  message's presence. `/api/v1/agents/pi:<uuid>/history` supplies that evidence.
  No daemon route or delivery decision needed changing.
- In v0.1.9 the button awaited only `refresh`. The history store's `reconnect`
  returns immediately if another read is running, so completion could precede
  the read. That version also predates the protection against snapshot-driven
  cancellation added in `0aa3191dd` for `history-unavailable-retry-noop`.
- Main had that protection and a `readNow` wait, but ran it **in parallel**
  with `refresh`. `readNow` can see a ready window with nothing running and
  finish before status reconciliation starts another history read. If
  `refresh` then encounters that read, its `reconnect` returns immediately:
  both promises are settled while the actual read is still pending.
- The synthetic browser reproduction on unchanged main reached `data-state=done`
  while its history response was deliberately withheld, instead of retaining
  `running` (`initial.log`, replay seed `893f958b38a51f71`). An ordinary rerun
  did not always hit the race. The final regression therefore explicitly holds
  the check's status request, changes synthetic native history to start a read,
  then releases status while withholding history. Restoring main's original
  action makes this controlled case fail with `done` instead of `running`
  (`red-overlap.log`, seed `351c4f9489359550`); restoring the fix passes it.
  This proves the remaining premature-completion race, not the exact
  circumstances of the reported installation. No person's account, history or
  logs were inspected.

The fix sequences `refresh` followed by `readNow` before recording completion.
It changes only the UI action's completion wait. Read deduplication, bounded
recovery, receipt interpretation, send reconciliation and resend rules remain
unchanged. No delay, forced resend or experimental switch was added.

## Verification

Tested the implementation based on `7249c2343`, with the final
`BrowserConversation.tsx` and `uncertain-delivery-recheck.spec.ts` changes in
this commit. All browser hosts, messages and receipt/history substitutions were
synthetic.

- `timeout 240 ./scripts/test-web-fast.sh`: passed; static checks, TypeScript,
  272 test files and 2,327 tests.
- `OH_BROWSER_WORKERS=1 OH_PORT_BASE=15300 timeout 240
  ./scripts/test-focused.sh --area browser --spec uncertain-delivery-recheck.spec.ts`:
  both new cases passed during development.
- From `web/`, with a private scratch TMPDIR, shared scratch lease,
  `umask 077`, `OH_BROWSER_WORKERS=2 OH_PORT_BASE=15300 OH_REPLY_DELAY_MS=60`:
  `timeout 360 npx playwright test tests/uncertain-delivery-recheck.spec.ts
  tests/history-unavailable-busy.spec.ts --repeat-each 3`: **15 passed**.
  This includes the existing long-history/other-agent-write regressions.
- New coverage: the controlled status/history overlap above; two presses each
  issue history reads and retain checking while
  a response is held; checked output changes with the controlled clock; checks
  do not resend; an undelivered receipt restores an enabled send with the draft;
  a subsequently readable history containing the message clears the warning
  and displays exactly one native user row. Axe finds no violations in the
  uncertain-send warning.
- `issuectl --root . doctor --json`,
  `python3 scripts/validate-project-view.py` and `git diff --check`: passed.
- Initial setup lacked the pinned Pi SDK fixture; installing it with the
  prescribed `npm ci --ignore-scripts` resolved that prerequisite. A temporary
  test typing error was fixed before the final green static and browser runs.

Logs are retained at `/var/tmp/agent-keep/uncertain-delivery-recheck-noop/`
(`initial.log`, `outcomes.log`, `red-overlap.log`, `red-overlap-trace.zip`,
`web-fast.log`, `browser-repeat.log`). No image,
captured HTML, installation data or external evidence is committed.

## Focused review

Local final-diff review covered the action's ordering, its conversation-key
completion guard, both callers' error handling, `readNow`'s bounded wait,
`refresh`'s queued-read behavior and the native-history/receipt reconciliation
paths. No remaining actionable finding. This is a UI completion-order change,
not a change to session ownership, delivery state semantics, contracts or
boundary authority, so a focused local review was chosen rather than an
independent semantic review. The tests above exercise the changed boundary.

No Go change: Go tests were not required or run. No full browser suite, clean
gate, real-provider run, deployment or live-account verification was performed.
Release confirmation remains pending; the test proves the UI against synthetic
host state, not a real provider's delivery behavior.

## Decisions for later review

- Keep existing delivery and resend decisions. Alternative: force a new send or
  redesign read deduplication. Neither is needed to fix the completion race and
  either would expand the risk beyond this button.
- Do not add a minimum spinner duration. Alternative: delay every result for
  visibility. A genuinely quick check should remain quick; a slow check must
  remain visibly running until its history wait ends.

## Live check

After the next release, in a conversation you own with an uncertain-delivery
notice, press **Tarkista keskustelun tila**. On a slow connection it should show
**Tarkistetaan…** until the check finishes. If the outcome remains unknown,
**Tarkistettu klo …** should show the new completion time. Wait at least a
second and press again: the time should advance again, without another send.
If history now contains the message, the warning should disappear. If the host
confirms non-delivery, the draft should remain available and sending should be
enabled. Do not induce a lost send by interrupting anyone else's work.
