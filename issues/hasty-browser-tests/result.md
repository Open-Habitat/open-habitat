# Readiness and ordering audit

The historical sample has 78 timing observations, grouped once each by the missing boundary below. These are observations, not distinct defects. Stale expectations are separate: compare the assertion with the current product contract before changing its synchronization. In particular, waiting longer cannot correct an obsolete feature-gate list or make an unrelated GET count as the intended read.

The current-tree counts are search counts at the start of the work, not counts of bugs. Search hits overlap; many already use the correct boundary.

| Pattern | Historical observations | Current-tree places to check | Right boundary |
| --- | ---: | --- | --- |
| Read, measure, or act before the target view or turn is ready | 31 | 446 `expect.poll` calls in 135 browser files; review one-shot DOM reads and action prerequisites, notably in `conversation-return`, `next-waiting-row`, `multiplayer`, and `large-send` | Wait for that conversation, control, turn, or rendered message; measure the element only in the relevant state. Poll a changing value, not an already captured sample. |
| The wrong request, or the test's own reply races the trigger, consumer, or teardown | 20 | 171 response waits in 86 browser files; 229 `route.fetch` calls in 126 files. Priority: `browser-conversation`, `archive-row-leaves-once`, `first-message-close`, `default-model-update`; also `queued-send`, `read-position`, `native-history`, and `lab-explain-mode` | Register before the trigger; match method, exact resource/variant, and result. Hold the real response and release explicitly; use CDP response-stage interception for keepalive across page close. Wait for the browser to apply the result when that's what is being tested. |
| Real timers, polling intervals, or automatic transitions overtake the test | 18 | 128 `waitForTimeout` calls in 65 browser files, and 100 clock installs/pauses in 44 files; look also at raw timers, particularly in `next-waiting-row`, `resilience-states`, and `reconnect-recovery` | Freeze before registering the product timer, then advance it deliberately; hold fixture transitions until the assertion has observed the intended phase. |
| Owned background work crosses a test, cleanup, or configuration boundary | 6 | Review cleanup and per-case fixture ownership in `worker-host.ts`, daemon site/schedule tests, and process helpers | Stop and join owned work before changing shared state, or give each case independent state. |
| File or process observed during asynchronous production or cleanup | 3 | 327 Go test sleeps in 136 files and 834 `os.ReadFile` calls in 312 files. Candidates include account-resources child readiness and nativegh renewal cleanup; not every file read is concurrent | Use the writer's completion signal if available; otherwise retry the actual predicate, distinguishing missing/incomplete output from completed incorrect output. |
| Settings lists drift (contract, not a timing observation) | — | Search index, Explain coverage, experiment catalog, all-switches and width sweeps, and the settings DOM inventory | Share the stable row identity and availability metadata; retain an independent browser check of actual rendered/searchable settings. |

## Changes

- Browser waits match the response method and resource, or the settled status of the submitted command along with its rendered reply. The keepalive cases use Chromium response-stage interception: the request on the wire is the browser's own, even when its reply is lost. The held-send restart now controls Pi readiness instead of assuming Chromium will win a six-second race.
- The reading-place test waits for every intermediate page to paint before delivering the next, then checks the saved offset and the paint trace. A warm-return diagnostic caught an unrelated idle browser-status read; the test now bounds that poll separately and still disallows conversation status/history reads on return.
- The experimental catalog supplies the feature inventory and release availability. Search keeps its own synonyms, Explain keeps authored cards keyed by routed section IDs, and a browser search targets a known, rendered switch without deriving its expected destination from the catalog.
- The Go proofs wait for the child's exec name or its atomically published launch arguments. The supervisor cleanup poll retries interruptions against the original deadline. The fast web check flags one-shot locator boolean assertions and fixed sleeps in shared browser helpers; intentional capture-only delays are not evidence of readiness.

## Verification

- Fast web after rebasing: generated reference, static checks, TypeScript, and 3,309 unit/component tests passed. The browser guard was also checked with failing and passing samples.
- Focused Go: both changed cases passed three times with the race detector, including the opt-in proof with the pinned Taskfleet and an isolated tmux socket.
- Chromium ordering run: 13 focused cases in the eight targeted specs passed three times each (39/39), with one worker, 2× CPU throttling, and seeded 0–250 ms reply jitter. Test and expectation budgets were not scaled. After rebasing onto the Claude sign-in changes, the six focused warm-return, reading-place, and default-model cases passed again under the same load, and the static and TypeScript checks passed.
- Browser settings: the experiment inventory and the search-to-switch journey passed. The lab default-model buttons passed at both widths in both languages.
- The wider Explain settings survey exposed a pre-existing, user-visible omission: no card for the rail's New workspaces disclosure (`@terrifically-careful-government`). It was filed unlaned and will be handled separately; the survey was left unchanged.

No whole-suite runtime comparison was run. The browser cases were not multiplied; fixed waits were removed where their end could be observed directly.

## Changelog

Equally matching experiments appear in settings search in the same order as their switches.
