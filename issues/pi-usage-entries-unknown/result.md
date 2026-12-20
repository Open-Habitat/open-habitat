# Pi usage entries are not conversation content

All top-level Pi `usage` entries are omitted from Habitat history and live progress. The native entries still link the branch and change its byte revision. Live RPC appends trigger only an agent-scoped invalidation; they do not add a transcript row, turn marker or status event. They are also transparent to the proof of an intentionally silent turn.

## Verification

Product revision: `a43eab4b3` (tree `b17b7b9aa168a8086ae11fa0cacb70126f8444cd`). All test data was synthetic.

- `umask 077; GOFLAGS='-v -run=^Test(UsageAppends|Silent|History|PiHistory|TailPage|ForwardPage|LiveTyped|SavedAnswer|Snapshot|LocalCommandDeltas)' scripts/test-focused.sh --area go --go-package ./internal/daemon`: 58 top-level tests passed; the opt-in disposable history fixture skipped. The new tests cover backward and forward cursors across usage, byte revision, live invalidation and intentional silence. The slim-history golden passed unchanged. The earlier, superseded full-package attempt was stopped; no full-package pass is claimed.
- `node --test internal/daemon/pi-device-test/usage-warning.test.mjs`: 3 passed; the companion can prove intentional silence with a cache warm inside the turn and still emits the next visible provider warning.
- Vitest: 160 passed across `HistoryView`, `conversationEvents`, `conversationStore`, `useNewSinceAway` and `contextUsage`. No client-side `usage` filter was added: the client receives projected history, not Pi entries.
- `umask 077; OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser --spec native-history.spec.ts`: all 10 passed.
- `scripts/check-generated.sh` and `scripts/validate-project-view.py`: passed. `issuectl doctor --json` reported no parse or schema errors; it still exits nonzero on unrelated tracker debt (including a pre-existing broken issue reference).
- Independent `/llm-review`: Astra found the intentional-silence gap; the final diff includes the fix and tests. Fable found no remaining defect in the filtering. A separate, synthetically reproduced mtime bug that can clear a worker failure was filed unlaned as `utterly-rebel-morning`.

## Decisions for later review

- **Usage figures:** Include cache warming in a future conversation spend total, labeled as background cache work, not as context size or reply tokens. Pi 1.9.0's `appendUsage` stores provider, model and usage separately from messages; Pi's own cost breakdown already includes those records. The Habitat context ring uses assistant-message context usage, and subscription meters are provider utilization readings. Neither changes here.
- **Browser cache warming:** Keep Pi's default `cacheWarming: "idle"` unless browser-session measurements show the refreshes cost more than they save. Pi 1.9.0 uses one-output-token refreshes on eligible cache routes during a run and for up to 30 minutes on the idle schedule. It normally requires at least $0.05 in estimated savings; it still makes a provider request, and the estimate is not a measured saving. The current 1.10.0 pin retains the same modes, default and usage record format. Habitat's existing idle process shutdown can end warming earlier. This fix changes no settings or accounting.

**Live trial (not run):** After upgrading, reopen an affected Anthropic conversation and leave a new eligible reply idle; the final reply should stay at the tail with no unknown card or extra unread/answer-ready indication before or after reopening.
