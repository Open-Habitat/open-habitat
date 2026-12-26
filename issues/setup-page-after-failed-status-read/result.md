# Result

A page loaded while the daemon is away no longer shows first-time setup. A
failed `/api/v1/onboarding/pi/status` read is retried quietly with
`readUntilAnswered`, the ordinary no-connection landing is shown meanwhile, and
the page recovers when the read answers.

## What changed

- `web/src/app/App.tsx`: only a definite `missing` Pi status opens first-time
  setup. `unavailable` (503), `unknown`, invalid responses and transport
  failures from the initial status read are failed reads: they are retried with
  the existing `readUntilAnswered` backoff (1 s → 30 s, paused while hidden,
  stopped by the page/load signal), and the first failure shows the ordinary
  `daemon_unavailable` landing through the existing failure path. The session
  read is awaited before the status retry so a login or session failure still
  answers promptly. A `missing` answer still confirms the session binding and
  enters onboarding as before.
- `web/tests/failed-first-read.spec.ts`: a new browser case loads the page
  while the status read answers 503, checks that the no-connection landing is
  shown and no first-time setup control appears, then lets the status answer
  and checks the workspaces recover without a reload.
- `web/tests/account-settings.spec.ts`: the unknown-status case expects the
  no-connection landing instead of the first-time setup gate, and still proves
  the settings page is not bypassed.
- `CHANGELOG.md`: records the fix under `[Unreleased]`.

## Proof

- Failure proof against the old `App.tsx`: the new browser case failed on
  `workspaces-unavailable-title` not being visible, because a 503 status showed
  the first-time setup instead.
- Focused browser (`scripts/test-focused.sh --area browser`): the new case and
  the rest of `failed-first-read.spec.ts` passed (4 cases); the updated
  `@account-settings direct settings subpage URL cannot bypass initial Pi gate`
  case passed.
- Vitest (`npx vitest run src/app/App.test.tsx src/app/HistoryView.test.tsx`
  from `web/`): 54 passed. An earlier full focused web run passed biome and
  typecheck and 2918 tests; its only failure was a `HistoryView.test.tsx`
  setup hook timeout that passed when rerun alone.

## Limits

- A status answer that remains `unknown` forever leaves the page on the
  no-connection landing rather than claiming the person is not set up; the
  existing retry ceiling of the initial load (60 s) and the landing's own
  bounded automatic retries still apply after that.
- The Pi sign-in page's own status poll keeps its existing `unavailable` view;
  this change is the initial gate that decides between workspaces and
  onboarding.
- No installed host was changed; the live trial remains.

## Decisions for later review

- **Treat `unknown`, `unavailable` and errors as failed reads.** Choice: retry
  the initial Pi status read and show no connection until it answers; only
  `missing` enters onboarding. Alternative: keep a short bounded retry and then
  show a manual retry button. Why: a failed read is not proof of setup, and the
  existing backoff plus hidden-tab pause makes an indefinite quiet retry safe.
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
