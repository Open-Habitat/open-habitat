# Result

A page loaded while the daemon is away no longer shows first-time setup. A
failed `/api/v1/onboarding/pi/status` read is retried quietly with
`readUntilAnswered`, the ordinary no-connection landing is shown meanwhile, and
the page recovers when the read answers.

## What changed

- `web/src/app/App.tsx`: only a definite `missing` Pi status opens first-time
  setup as a new person. `unavailable` (503), invalid responses and transport
  failures from the initial status read are failed reads: they are retried with
  the existing `readUntilAnswered` backoff (1 s → 30 s, paused while hidden,
  stopped by the page/load signal), and the first failure shows the ordinary
  `daemon_unavailable` landing through the existing failure path. A valid
  `unknown` reply is the daemon's answer about the credentials, not a failed
  read, so it still reaches the unconfirmed gate and lets someone with an
  expired sign-in open the sign-in page. Shared views (`opensWithoutAI`) do
  not wait for the visitor's status retry, preserving that they open when only
  the visitor's AI status is unavailable. A manual Retry, the landing countdown
  or a wake aborts the waiting status read so the next load starts at once.
  The session read is awaited before the status retry so a login or session
  failure still answers promptly.
- `web/tests/failed-first-read.spec.ts`: a new browser case loads the page
  while the status read answers 503, checks that the no-connection landing is
  shown and no first-time setup control appears, then lets the status answer
  and checks the workspaces recover without a reload. A second case pauses the
  browser clock while the read waits, lets the status answer and presses Retry,
  proving the button wakes the waiting read and opens the workspaces.
- `web/tests/account-settings.spec.ts`: unchanged from main: an `unknown`
  status still goes to the sign-in gate and cannot bypass it into settings.
- `CHANGELOG.md`: records the fix under `[Unreleased]`.

## Proof

- Failure proof against the old `App.tsx`: the new browser case failed on
  `workspaces-unavailable-title` not being visible, because a 503 status showed
  the first-time setup instead.
- Focused browser (`scripts/test-focused.sh --area browser`): all cases in
  `failed-first-read.spec.ts` passed (5 cases, including the paused-clock Retry
  wake); `@account-settings direct settings subpage URL cannot bypass initial
  Pi gate` passed.
- Vitest (`npx vitest run src/app/App.test.tsx src/app/HistoryView.test.tsx`
  from `web/`): 54 passed. An earlier full focused web run passed biome and
  typecheck and 2918 tests; its only failure was a `HistoryView.test.tsx`
  setup hook timeout that passed when rerun alone.

## Limits

- A valid `unknown` status still reaches the sign-in gate, because the daemon
  returns it for an expired sign-in or unsafe credential files as well as a
  failed helper; only the failed-read answers (503, transport, invalid reply)
  show no connection and retry.
- The existing retry ceiling of the initial load (60 s) and the landing's own
  bounded automatic retries still apply after a lasting outage.
- The Pi sign-in page's own status poll keeps its existing `unavailable` view;
  this change is the initial gate that decides between workspaces and
  onboarding.
- No installed host was changed; the live trial remains.

## Review

- External review (Claude Opus 5.6, finder call
  `8b2cf1768fbc4d9b9229a36de6ad423b`) found three defects: treating a valid
  `unknown` reply as a failed read locked an expired sign-in away from the
  sign-in page; retrying before checking shared routes blocked a shared view
  on the visitor's own AI status; and the landing's Retry did not wake the
  waiting read. Fixed by retrying only failed reads (unavailable, transport,
  invalid), reading shared routes before the retry gate, and having manual or
  automatic refresh abort the waiting status read; the paused-clock Retry test
  and existing unknown-status account test cover the first and third, and the
  shared-route ordering is covered by code review.

## Decisions for later review

- **Treat `unavailable` and failed reads as retryable, not a valid `unknown`
  answer.** Choice: retry the initial Pi status read when it failed and show no
  connection until it answers; a valid `unknown` still opens the sign-in gate.
  Alternative: retry `unknown` too. Why: a failed read is not proof of setup,
  while `unknown` is the daemon's answer for an expired sign-in or bad credential
  files and must let the person sign in again.
- **Await the session read before retrying Pi status.** Choice: session first,
  then status retry. Alternative: keep both reads in `bothReads` with the
  status retry inside it. Why: a session `login` or session failure must not
  wait for an indefinitely retrying status read; the snapshot's paired identity
  check is unchanged.
- **Reuse the ordinary `daemon_unavailable` landing.** Choice: show the
  existing no-connection landing on the first failed status read. Alternative:
  a new status-specific message. Why: the issue asks for the ordinary
  no-connection state, and the landing already names the retry and retains the
  person's offline work.
