# Result

## What changed

The browser half is implemented behind the shared `new-shell` switch, on top
of the landed server contract (`/api/v1/account/workspace-quick-choices`).

- A plus in the sidebar (above the rail title) and in the phone's upper corner,
  with Alt+N, opens an empty message field. No conversation is created and no
  agent starts before the first message is sent. The workspace's own start
  button, the rail's row actions, the home cards and a schedule's prompt-change
  path open the same field when the switch is on. With the switch off the old
  paths are unchanged.
- The field carries the workspace place: the name, why it is suggested (`olit
  juuri täällä`, `oletuksesi`, `käytät tätä eniten` or `Vaihdettu, oli …`),
  up to five buttons, `Muut` with search, and the default line. Changing the
  place keeps the text and attachments (the draft is moved to the new
  workspace's new-conversation draft before the route changes).
- `Muokkaa` opens the person's list: dragging or arrow keys, `Oletukseksi`,
  remove, add, `Palauta käytetyimmät`, announcements and `Kumoa`. Saves go
  through `PUT /api/v1/account/workspace-quick-choices`; a failed save restores
  the previous visible list and says so.
- An offer of a newly common workspace (`Lisää` / `Ei`) answers the contract's
  offer, and its answer is removed from the place once saved.
- `#` at the start of the first message lists and completes workspaces;
  selecting one removes the token and changes the place. A whole name followed
  by a space does the same. Elsewhere in the message `#` stays text. Enter,
  arrows, Tab and Escape work in the list.
- An unfinished new-conversation draft stays in its workspace's existing
  session-storage draft; the plus scans the person's quick order for it and
  resumes it with the `Tämä viesti jäi kesken` line and `Aloita tyhjästä`.
- Explain-mode cards NC01–NC05 describe the plus, the place, the list editor,
  the offer and `#`, in Finnish, English, Japanese, Simplified Chinese and
  Traditional Chinese. All other new texts are in the same five languages,
  and the locale source records are refreshed.
- The new shell's phone corner reserves space for the plus so it does not
  overlap the conversation header.

## Proof

- `scripts/test-focused.sh --area web`: passed — Biome check, typecheck, UI
  reference check and the full Vitest run (344 files, 3036 tests).
- `scripts/test-focused.sh --area browser --spec new-conversation-plus.spec.ts
  --tag @new-conversation-plus`: 3 passed. It covers mouse and keyboard
  use (Alt+N, arrows in the five buttons, Escape closing `Muut`, `#` at the
  start and whole name + space, Enter selecting), 1440 and 390 px, the offer,
  list edit with undo, draft recovery by the plus, and asserts zero `POST
  /api/v1/conversations` before the first send and at least one after it.
- `scripts/test-focused.sh --area browser --spec first-message-close.spec.ts
  --tag @first-message-close`: 2 passed, with the switch off and with
  `new-shell` on. The first message is found once after closing the tab while
  creation is held, sent or left in the field, never both.
- `scripts/test-focused.sh --area contracts`: passed (149 schemas, 241 fixtures,
  54 scenarios, 0 stale translations).
- Screenshots from the product at 1440, 900 and 390 px, light and dark,
  Finnish and English, including the `Muokkaa` and `Muut` dialogs, are under
  `~/.local/state/oh-conductor/shots/new-conversation-plus/`.
- I saw the new browser spec fail while whole-name completion did not fire on
  first input and while the phone plus overlapped the header; both were fixed
  before the passing run. The zero-POST assertion is the check that fails for
  the old immediate-creation path.
- A few earlier whole-suite Vitest runs timed out in unrelated tests
  (`FileViewer`, `GitLabConnection`, `finnishScan`) under host load; the final
  focused web run above was clean.

## Limits

- The schedule's workspace choice from the prototype has no production UI to
  attach to: schedules are created by asking the agent, and the Ajastukset page
  has no new-schedule field. The schedule prompt-change action opens the
  new-shell empty field in the schedule's workspace with its draft, so the
  quick place is used when that field exists.
- The prototype's sixth list item under the line is not supported: the server
  contract limits the saved list to 1–5 workspace ids, so adding is disabled at
  five with the reason `Kaikki viisi nappia ovat varattuja.`
- `Muut` lists and searches existing visible workspaces; creating a new
  workspace from that dialog (the `uusi työtila` row in NOTES.md item 7) is not
  built here, because the product's New workspace page owns creation.
- Unfinished unsent drafts remain in session storage as before (the plus finds
  them in the same tab); only a first message already being created is kept in
  local storage by the separate first-message recovery fix.
- The front page's field was not made, as the issue says.

## Decisions for later review

- **Deferred creation on the existing route, not a separate `/new` route.**
  Choice: `/workspaces/<id>?conversation=new` with a `deferred` creation view
  and `onFirstMessage` starting the existing creation path. Alternative: a
  prototype-like `/new` page. Why: it reuses the production composer,
  attachments, dictation, start page, model picker and creation recovery, and
  the phone and workspace layouts stay consistent; nothing is created until
  the first send.
- **Draft moved between existing per-workspace keys.** Choice: the existing
  `creationKeys(identity, workspace).draft` storage, moved to the target
  workspace when the place changes and resumed by scanning quick order.
  Alternative: a new global new-shell draft key. Why: it needs no new store and
  keeps working with existing prepared drafts, link arrivals and the
  first-message recovery path.
- **Contract's five-item limit wins over the prototype's sixth row.** Choice:
  `Muut` shows non-button workspaces and editing stops adding at five.
  Alternative: keep six in the editor and send only five. Why: the server
  contract refuses a list over five, and silently dropping a choice would be
  worse than disabling the action with its reason.
- **Offer shown also when the offered workspace is currently open.** Choice:
  answer the offer from the place regardless of which workspace is open;
  alternative: hide it while standing in the offered workspace. Why: a person
  who opened it from `Muut` can still add it to the buttons without going
  elsewhere.

## First for a reviewer

- `App.tsx`: `openNewConversation`, `deferredNew` and `creation.onFirstMessage`,
  including coexistence with `rememberPendingCreation`/recovery from the
  first-message-close fix and the switch-off paths; `creationViews` clearing
  and `closeCreation`.
- `NewConversationTools.tsx`: `#` completion timing (native input event runs
  before React's change commit; whole-name completion is handled in the draft
  effect), dialog focus/Escape, list save/undo and failed-save rollback.
- `WorkspaceRailView.tsx` and `Navigation.tsx`: plus placement with the new
  shell's place strip, collapsed rail and phone toolbar; the phone fixed
  positioning and header padding rule.
- `BrowserConversation.tsx`/`PendingConversation.tsx`: `newShellPlace` inside
  `beforeField` for the creating view and the first-message model picker path.
- `useWorkspaceQuickChoices.ts` and `workspaceQuickChoicesState.ts`: request
  refresh key, workspace visibility filtering and place resolution.

## Acceptance

The acceptance criteria stay unticked for the human live trial and the
independent review run by the conductor on the landed change.
