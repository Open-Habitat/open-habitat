# Result: diagnostic delivery; original delay remains open

Status remains **testing**. The tree at commit `965627d98` contains diagnostics and regression coverage, not a proven fix for the reported delay. The conductor explicitly chose this narrower delivery after the synthetic reproduction attempts converged normally.

## Analysis

The operator reported that a renamed conversation remained an untitled new-conversation row with a grey dashed ring, then moved to its correct rail section with its native title without another rename. The native session and conversation CLI had already contained the chosen name.

The temporary creation row in `web/src/app/railNow.ts` fits both symptoms: its title is the new-conversation placeholder and it has no observed activity. `agentMark`/`activityMark` therefore render the unknown dashed ring. This is not a model-provider logo failure. `App.tsx` stops supplying that row when the snapshot lists the created agent; the ordinary row then uses the native title and activity. A delayed or rejected snapshot can leave the temporary row visible even while the open conversation follows its own status/events.

No ten-minute title cache was found. Creation and naming invalidate snapshots; agent-scoped invalidations are paced at one second, and the application coalesces refresh requests behind one in-flight read. The live-stream failure path retries unsuccessful reads, but previously neither recorded that failure episode nor logged it: its suppression of the connection-loss banner also suppressed useful diagnostic evidence. HTTP 200 in the server log cannot establish that the affected browser accepted the response body.

A synthetic test holds a pre-creation snapshot across creation, a completed first turn, automatic naming and manual rename, then delivers the stale snapshot. The existing code promptly replaces the placeholder with the correctly named settled row, without navigation or manual refresh, and preserves the name after reload. Ordinary naming tests also pass. Thus that ordering alone does **not** reproduce the reported minutes-long delay. The affected browser's rejected-body classification or accepted snapshot contents were not available, so neither a missed event nor a client rejection is established as the original cause.

## Delivered diagnostics

The existing authenticated, CSRF-protected `client/load-failure` endpoint now records ongoing as well as recovered episodes in the **gateway log**, using `client_load_failed`. It is not a new daemon endpoint or a new identity authority.

- Failed snapshot refreshes are recorded even when the live event stream keeps the connection banner hidden. The report retains the first failure's closed classification, HTTP status when available, duration and attempt count. No response/error text is sent.
- Creation-reply placeholders still missing from the catalog after five seconds produce `reason: catalog_missing`, a missing-conversation count and accepted-snapshot count. For this reason, `attempts: 0` means no subsequent snapshot has been accepted; positive counts distinguish accepted snapshots that still did not resolve the placeholder. Renders, timers and local title overlays do not increment that count.
- Only catalog inclusion is reported as recovery. Replacement/dismissal without that evidence is not recovery. Identity cleanup drops the episode.
- Ongoing observations are first reported immediately when eligible, then spaced at 30 seconds, doubling to a 15-minute ceiling. Reports are best effort and never retried. The existing host-wide limiter still applies and can discard a diagnostic.

All new payload fields are closed enums or bounded numbers. Conversation IDs, names, paths, message content and arbitrary exception text stay out of these reports. A catalog-missing report describes the browser's missing catalog observation; it does not prove that the underlying session is absent or that a rename failed.

## Verification

The final runnable code is commit `965627d98`; the final checks below cover that tree. Merge preparation rebased the work onto newer main and conflicted only in generated contract fingerprints. Regenerating from both sets of schemas preserved both changes; range-diff showed no other change to the replayed implementation. Web, gateway, contracts and changed browser specs were checked again after the rebase. Runs used `umask 077`, outer timeouts and at most two browser workers. No full browser suite or clean gate ran.

- `./scripts/test-focused.sh --area web`: passed static checks, TypeScript and **275 files / 2338 tests**.
- `./scripts/test-focused.sh --area go --go-package ./internal/gateway`: passed. Includes closed diagnostic input, authentication/CSRF/origin refusals, rate limiting, ongoing logging and zero accepted snapshots for catalog episodes.
- `./scripts/test-focused.sh --area contracts`: passed generated drift and **114 schemas / 189 fixture files / 45 scenarios**.
- Focused browser run of `conversation-rename-convergence.spec.ts`, `loading-landing.spec.ts`, `refresh-identity.spec.ts`, `reconnect-recovery.spec.ts`, and `lab-snapshot-refresh-live.spec.ts`: loading/reconnect and live-refresh cases passed. The identity-mismatch expectation initially still waited for recovery after identity cleanup; it was changed to assert the ongoing report before cleanup.
- Final direct, named Playwright run with `--repeat-each 3` of `conversation-rename-convergence.spec.ts` and `refresh-identity.spec.ts`: **21 passed**. A repeat exposed a test clock advancing past the diagnostic's deadline before its response; the test now awaits the response before advancing time. The rebased repeat also exposed an existing `pauseAt(new Date())` target arriving in the browser after its target time; both touched clock setups now pause ahead of the browser's own clock. These were fixture-ordering corrections, not unexplained ignored failures.
- Final lab `lab-snapshot-refresh-live.spec.ts --repeat-each 3`: **3 passed**. The browser received HTTP 204 for an ongoing live snapshot-failure report without showing a connection-loss banner.
- Existing `lab-conversation-name.spec.ts`: **3 passed** during initial investigation, including its accessibility check. The initial attempt lacked the Pi SDK fixture; installing the pinned dependencies resolved that prerequisite before the passing run.
- `issuectl doctor --json`, `python3 scripts/validate-project-view.py`, and `git diff --check`: passed.

Named repeat runs used a fresh leased directory under `/var/tmp/agent-scratch`, with the runner's ordinary browser fixture. Logs and local review/assessment evidence are retained under `/var/tmp/agent-keep/profoundly-flippant-price/`. No screenshots or captured HTML were committed; there is no visual design change.

## Review

An independent `/llm-review` used `claude-fable-5-2` as finder and `gpt-6-astra` as verifier, followed by `/assess-findings`. The contract-facing logging surface warranted checking the input/privacy boundary despite the unchanged authorization path. Four confirmed findings were fixed: false recovery on placeholder dismissal, render-based rather than snapshot-based counts, constant-rate diagnostic contention, and episodes crossing identity cleanup. Focused regressions cover the corrections. No new issue was filed from review uncertainty.

## Decisions for later review

- **Diagnostic-only landing, issue left testing:** the conductor chose this over claiming a speculative fix or stopping with analysis alone. The parent supplied additional read-only evidence and authorized continued synthetic analysis; no unanswered decision was taken by timeout default.
- **Five-second threshold:** tolerate ordinary creation/catalog latency but record a visibly lingering placeholder; alternatives were logging every transient creation or waiting minutes.
- **Existing gateway diagnostic endpoint:** reuse its authentication, validation and rate budget instead of creating a daemon logging route or moving identity authority. This means operators should inspect gateway diagnostics, not only daemon request logs.
- **Counts rather than session details:** distinguish missing accepted snapshots from accepted-but-unresolved catalog observations without exporting private conversation data.

## Still unverified

The original occurrence's cause and a live fix are **not established**. This branch was not deployed and no live browser verification was performed. After installation, a recurrence should be correlated with the new ongoing diagnostics before changing title precedence, refresh scheduling or native session state. The original issue must not be closed merely because the synthetic convergence case passes.
