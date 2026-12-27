---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
related: ['@workspace-quick-choices']
lane: unlaned
preparation: ready
collision: [internal/daemon/workspace_quick_choices_linux.go, web/src/app/useWorkspaceQuickChoices.ts, web/src/app/NewConversationTools.tsx]
---

# The new conversation page has no workspace buttons when the first read is slow

A new conversation shows no workspace buttons, only *Muut 15…*, *Napit käytön mukaan* and *Työtiloja ei saatu luettua* (maintainer, 27.12.2026, v0.2.0). The workspaces themselves were read: the line counts them. What failed is the list of the most used ones.

Observed in the daemon log of that installation: the first `GET /api/v1/account/workspace-quick-choices` after the upgrade took 15.1 s and ended `client_canceled`. It was the only such request in the following half hour.

- The daemon works out use by scanning the active branch of every conversation (about a thousand files, 970 MB there) inside the request. The scan is cached in memory, so every daemon restart starts from nothing.
- The browser gives up after 5 s (`readTimeoutMs`), keeps the error and does not ask again until the page is reloaded or the visible workspaces change, although the daemon's cache was ready ten seconds later.
- The request log's fixed route words have `quick-choices` but not `workspace-quick-choices`, so the daemon's line reads `/api/v1/account/{id}`.

A new person meets a related gap: with more than five workspaces and no use, `quick` is empty by rule, so they get no buttons either. The maintainer's decision: the first list is always filled by some reasonable guess.

## Next action

- The daemon answers at once from what is cheap (each conversation's working directory and last change), while the exact use is read in the background, started without waiting for the first request. The exact order replaces the guess when it is ready.
- Without a saved list, `quick` is filled to five from the visible workspaces: used ones first in today's order, then the most recently changed, then by name. A saved list is never filled or reordered.
- The browser reads again after a failure and when a new conversation is opened. While it has no answer it shows its own guess from the workspaces and conversations it already has, not an error. Buttons do not change place under the person's pointer in an open page.
- Add the route word to the request log.

## Acceptance Criteria

- [x] With a thousand conversations and an empty cache, the first read answers well under a second and has buttons.
- [x] A failed or slow first read leaves working buttons and no error line, and a later read repairs it without a reload.
- [x] A new person with more than five unused workspaces gets five buttons and a default; with five or fewer, all of them.
- [x] A guess is never saved as the person's own list, and never raises the offer of a newly common workspace.
- [x] A saved list keeps its order and contents.
- [x] The request log names the route.
