# Cache warming no longer clears unseen worker failures

A retained failed worker stays visible after Pi appends `cache_warm` usage records. The daemon compares the failure with the last conversation activity on the active native branch. A later message supersedes it; a usage record, internal system message, or message on an abandoned branch does not. File modification time, size, and revisions still describe physical freshness and cursor validity.

The rest card and Pi's catch-up use conversation activity for worker news. Cache warming also leaves restart wake eligibility, scheduled outcome timing, and the just-compacted state alone. A detached handoff checks for a newer native input rather than comparing the session file's modification time with the stop.

## Verification

- `scripts/test-focused.sh --area go --go-package ./internal/daemon` under `umask 077`: 109 top-level tests passed in the focused history, snapshot, rest, wake, schedule, handoff and context selection. The regression appends two cache-warming records after a retained worker fails, then checks that genuine later input supersedes it even with an older file mtime. It also covers missing branch evidence, abandoned branches, and a cache append concurrent with the snapshot's tail read.
- Pi companion tests: 46 passed across catch-up, usage warnings, turn modes, provider retry, and upgrade notices.
- `OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser` under `umask 077`: 28 passed across `rest-card.spec.ts`, `conversation-handoff.spec.ts`, `conversation-context-view.spec.ts`, `named-workers.spec.ts`, and `native-history.spec.ts`.
- Independent review found that a full-history scan could overrun the snapshot budget or repeatedly time out, and that an unreadable branch could resurrect a superseded failure. The final check reads the active tail under the optional budget, tolerates concurrent appends, and treats an unproved read as unknown.
- Generated contract check passed. Project View validation still reports four pre-existing unresolved example links in `issues/relative-file-link-404/result.md`.

**Live trial (not run):** After deploying, use a browser Pi conversation with an eligible Anthropic reply and a disposable worker that fails with retained work. Check that the failure remains visible after an idle cache refresh and after reloading the browser, without sending anything in between. Then send a new prompt and confirm that it supersedes the failure.
