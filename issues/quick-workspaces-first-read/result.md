# Result: workspace buttons on the first read

## Changelog

- **Fixed:** The new conversation shows workspace buttons on its first, slow read and for a new person, filling the list with a cheap guess while exact use is read in the background.

## What changed

- **Daemon first read.** `workspace_quick_choices` now answers immediately from each conversation's working directory and last change, without waiting for history scans. Without a saved list, `quick` is filled to five from visible workspaces: used ones first in exact use order, then the most recently changed, then by name. A saved list is filtered for visibility but never filled or reordered. A guess never writes preferences and never raises an offer; exact use replaces it on a later read.
- **One background scan.** A single daemon worker scans session files one at a time, starting with the daemon and stopping with it. The scan carries the daemon context into the native stream reader, stops inside a large file and skips its unread remainder. Requests never wait for it; the scan shares the snapshot's session facts cache.
- **Browser recovery and stability.** While there is no answer the page shows its own guess from current workspaces and conversations. A failed read retries quietly with the existing backoff helper; opening a new conversation reads again and adopts the best answer already available, locking its button order for that open page. A save aborts and invalidates outstanding retries, so an older read cannot clear saving or overwrite the saved list. Nested worktree conversations count for their parent workspace.
- **Copy and log.** Read failures no longer show an error line; the unused read-failure text is removed from every language catalog, and the error line remains only for a failed save. The request log names `/api/v1/account/workspace-quick-choices`. The generated UI reference is refreshed. No contract change and no new stored file.

## Proof

- Focused Go checks (`GOFLAGS='-run=^(TestWorkspaceQuickChoices|TestAccountPreferences)' ./scripts/test-focused.sh --area go --go-package ./internal/daemon`) passed with race detection, plus the affected snapshot/process/native-stream tests. New cases cover an artificially blocked scan's first answer and later exact replacement, one scan at a time, daemon shutdown, cancellation inside a real 6 MB session stream, new-person fills for five and seven workspaces, a guess never raising an offer or touching preferences, and a saved list keeping its order and contents.
- `./scripts/test-web-fast.sh` passed: Biome, TypeScript, UI-reference drift check, and 355 Vitest files / 3,137 tests. New hook tests prove an open page keeps its opening order, the next opening adopts the newer answer, and both stale-read/save orderings leave the saved list correct.
- Browser spec `web/tests/quick-workspaces-first-read.spec.ts` passed three times with `OH_REPLY_DELAY_MS=60`: the first quick-choice GET fails, the page still shows guessed place buttons with no error line, and the next read delivers the saved list and offer without reload.
- Independent Astra review: call `5d14f1a8e92f464aa411662794dc2647`, receipt `2026-12-27-llm-review-workspace-quick-choices-first-read`. Its five findings were confirmed and fixed in `ade0db735` and `6391964a3`; the checks above ran after those fixes.

## Decisions and limits

- The exact scan stays one file at a time with a single worker so it cannot multiply load against the snapshot or first conversation start.
- The cheap guess can be misled by scheduled or agent activity; the next exact read replaces its order, as the issue accepts.
- No read-failure error remains in the new-conversation copy; the landing page's own workspace-read failure wording is separate and unchanged.
- The exact use of the last finished scan stays in force while histories keep changing, and each read asks for a refresh. Before this follow-up any changed history sent the reply back to the guess, which with a working agent meant nearly always.
