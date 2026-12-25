# Result: a failed first read recovers without a reload

## What changed

- **A failed read is tried again quietly.** A new `readUntilAnswered` helper (`web/src/app/readRetry.ts`) retries a failed read with a growing wait (1 s, 2 s, 4 s … capped at 30 s) until a read answers or its `AbortSignal` aborts with the page, identity or credential change. Retries pause while the tab is hidden and resume on `visibilitychange`, so an idle background tab does not spawn model helpers or keep asking. The wait grows so retries add less load as an outage lasts.
- **Views recover in the same tab.** `ViewHost` no longer turns a failed `/api/v1/views` read into `viewsAvailable = false`; it stays unknown and retries. An empty `204` is still the definitive answer that the installation has no views and is not retried.
- **Models and New conversation recover in the same tab.** `PiModelsProvider` retries a failed `/api/v1/pi/models` read with the same backoff while still exposing the failure to pickers (`error`), and clears it on the next success. The App's default-agent observation retries quietly; after three failed attempts it shows the existing "models could not be confirmed" explanation and refresh button instead of loading forever, without stopping the retry loop. A focus or explicit refresh reads immediately and resets the wait; unmount or identity change stops the timer.
- **Generated UI reference updated.** `internal/daemon/ui-skill/references/app--ViewHost.tsx.md` follows the source change.

## Cause of the refused reads

Derived from the daemon and gateway code, not measured live: the daemon accepts browser requests through `guardListener` (`internal/transport/transport_linux.go:781`), whose connection slots have the same capacity as `maxStartupQueue`, 64 (`internal/transport/agent_linux.go:45`, used at `transport_linux.go:715`). `Accept` closes a connection when all 64 slots are busy (`transport_linux.go:806`). The gateway's proxy opens a fresh Unix connection per request (`DisableKeepAlives` is true), so its `RoundTrip` fails, logs `daemon_exchange_failed` and answers 503 `daemon_unavailable` (`internal/gateway/proxy_linux.go:242-244`).

A home page mounts one `HomeCard` per conversation, and each card reads its recap on mount (`web/src/components/HomeWorkspaces.tsx:113`). With about 130 conversations under *Your turn*, that is about 130 simultaneous recap reads plus the views and model reads on the same load, exceeding the 64 slots; reads that arrived after a slot freed succeeded, which is why 1–25 of 156 failed and why with 69 conversations none failed. A short outage produces the same 503 response through failed dials or broken exchanges, not through this cap, and the page now recovers from either.

The second part of the next action — asking for fewer reads at once — is left as a follow-up because it changes how the page loads card recaps and how the daemon bounds concurrent connections. It would take either reading recaps only for cards in sight (for example an `IntersectionObserver` on `HomeCard` with a small shared concurrency queue) or a bounded queue in `guardListener` instead of closing excess connections; the first directly lowers the burst and the second removes the spurious refusal but must preserve a deliberate concurrency bound. Neither is required for a failed read to recover, and neither changes the stored data or contract.

## Proof

- Web unit tests (`npx vitest run src/app/readRetry.test.ts src/app/ViewHost.test.tsx src/app/PiModels.test.tsx`): 24 passed.
  - `ViewHost.test.tsx`: `recovers a failed first view read without a reload` — **seen failing before the fix** (503 left no view offer); `keeps retrying a failed view read but stops when the page goes`; updated `shows no offer where the installation has no view origin` now advances 60 s and proves a single `/api/v1/views` read (204 is final).
  - `PiModels.test.tsx`: `recovers a failed first catalog read quietly without a reload` — **seen failing before the fix** (503 left the catalog unloaded); it also proves the failure state is shown during the failure and cleared by the retry; `stops retrying a failed catalog read when the page goes`.
  - `readRetry.test.ts`: backoff intervals, failure reporting, hidden-tab pause/resume, capped wait and abort stop.
- New browser spec `web/tests/failed-first-read.spec.ts` against the synthetic host (3 passed):
  - `a failed first view list read recovers without a reload` and `a failed first model read enables the New conversation control without a reload` — **both seen failing before the fix** (no view offer and New conversation disabled respectively).
  - `a lasting model read failure explains itself and can be rechecked` proves the failure row and refresh button remain available while retries continue.
- `npm run typecheck --prefix web` and `npm run check --prefix web` pass.
- `scripts/test-focused.sh --area web` passes: 336 files, 2960 tests. (An earlier parallel run hit one unrelated `useReadingPosition.test.tsx` timing failure; it passed alone and the final full run was clean.)
- No Go files changed, so no Go suite was needed; the refused-read cause is established from the daemon/gateway code above. No contract or stored format changed.

## Limits and decisions for later review

- **Retry until an answer.** Choice: retry any failed read indefinitely while the page or identity that started it is alive, with 1 s to 30 s backoff, paused while hidden; abort on unmount, identity, credential change or replaced read. Alternative: stop after a fixed number of attempts or retry only 5xx/transport errors. Why: a failed read is not an answer, a short outage should not hide a feature until reload, and the growing wait plus hidden-tab pause prevents retries from adding to the load; `204` remains the only no-views answer.
- **Models keep the last answer during a failed recheck, but show a lasting failure.** Choice: `PiModelsProvider` keeps any loaded catalog and shows its error state until the next success; the App keeps loading for the first three failures, then shows the existing model-unconfirmed explanation and refresh button while still retrying. Alternative: show the failure on every first failed read, or keep loading forever. Why: the feature recovers by itself without hiding a lasting failure such as a broken native settings file or helper crash; a definitive `catalog_status: "unavailable"` reply is still shown as before.
- **The connection cap stays as it is.** Choice: leave `guardListener`'s 64 slots unchanged and recover on the page; leave off-screen recap reads for a separate change. Alternative: raise or queue the daemon slots, or lazy-load recaps. Why: the brief asks for the smallest safe change before the freeze, and changing the daemon's concurrency bound or the home page's card loading is a separate load/authority trade-off described above.
- **No new stored data or contract change.** Retry state lives only in component memory and timers and disappears with the page.

## Decisions for later review

- Retry failed view and model reads indefinitely with exponential backoff (1 s → 30 s), pausing while hidden and stopping on abort; treat `204` as the definitive no-views answer.
- Keep existing data while a model read retries, expose the provider error state, and show the App's model-unconfirmed explanation after three failed reads without stopping retries.
- Leave daemon connection cap and off-screen recap reading as the named follow-up.

## Review

- **Independent review (Claude Opus 5.6), call `369e72ae301d4d87a0e230c8ac8553b7`** found one must-fix and one should-fix, plus test/result nits:
  - Must-fix: a lasting model-read failure lost its visible failure state and kept showing loading with no refresh explanation. Fixed by restoring the provider's `error` state and adding the App's `defaultReadFailed` explanation after three attempts without making it an effect dependency; covered by the new lasting-failure browser test.
  - Should-fix: hidden tabs would keep spawning model helpers in both retry loops. Fixed by pausing retries on `document.hidden` in the helper and provider timer and resuming on `visibilitychange`; covered by `readRetry.test.ts`.
  - Nits: browser model-read count now polled; retry-stop tests advance one retry before unmounting; the 204 test now advances 60 s and asserts one read; this result now says the 64-slot cause is derived from code, not measured, that a short outage's 503s are not from the cap, and that with 69 conversations none failed.
- Corpus receipt: `2026-12-25-llm-review-first-read-retry` (call `369e72ae301d4d87a0e230c8ac8553b7`, model `claude-opus-5-6`, role `finder`).
