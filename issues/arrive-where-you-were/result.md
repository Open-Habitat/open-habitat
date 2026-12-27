# Habitat opens where the person was

Implemented behind the existing one `new-shell` switch, on top of
`workspaces-page` and `new-conversation-plus`. With the switch off nothing
changes.

## Every row of the round's table

| What the front page does today | Where it went |
| --- | --- |
| `/` changes to `/workspaces` | `/` is arrival: the last open conversation in this browser, otherwise an empty new conversation. `/workspaces` is the page of workspaces. Old bookmarks to `/` and `/workspaces` both work. |
| Installed phone app's start address `/` | The same arrival. |
| Workspaces and their open conversations as cards | The page of workspaces and the conversation rail; the old workspace list is gone from the rail behind the switch. |
| A card's status recap and *Seuraavaksi* | The workspace's own page and its conversation cards; the waiting rows on the workspaces page show the question, the recap's next step or the last reply's first line. |
| Archiving from a card | The rail row and the conversation header; archiving the open conversation opens the next waiting conversation, otherwise an empty field in the same workspace. |
| Git branch and change counts | The workspace's own page, unchanged. |
| *Uusi työtila* | The page of workspaces and the new-workspace page. |
| A new conversation from a workspace row | The plus and the rows on the workspaces page. |
| AI sign-in and the rest of onboarding that replaces everything | Unchanged; it does not depend on a front page. |
| A guest's shared output above onboarding | A guest with no AI account and only what was shared comes straight to it: one received output or shared conversation opens itself; several open the outputs page. |
| Notice: the archive could not be read whole | The top bar's bell (the archive page keeps its own notice beside the archive). |
| Notice about the separate work-copy rule | The top bar's bell, with its controls. |
| Sign-in and sign-out | Both lead to arrival. |
| Closing Settings and a place with nothing behind | Both close to arrival. |
| Deleted workspace, *Kaikki työtilat* link, missing conversation | The page of workspaces (their existing links stay). |
| A new conversation when AI is missing | Onboarding, as before. |
| Server name, phone house icon, phone title *Etusivu* | The server name opens arrival; the old house link is gone and the phone's upper corner has the plus; the phone title names the page or conversation instead of a front page. |
| After archiving | The next waiting conversation, otherwise an empty field in the workspace that was archived from. *Palauta* stays visible in the archive notice. |

## What changed

- **Arrival memory.** `web/src/app/arrival.ts` remembers the conversation
  last open in this browser, per person, in `localStorage`. A second tab finds
  the same conversation; another computer starts in an empty new conversation.
  A conversation that is archived, removed or in a workspace that is gone is
  not offered back.
- **`/` and `/workspaces`.** With the switch on, `/` no longer redirects to
  `/workspaces`: it opens the remembered conversation, otherwise the new
  conversation's empty page (nothing is created and no agent starts). The
  old shell still redirects `/` as before.
- **After archiving.** Archiving the open conversation goes to the first
  waiting conversation (never the archived one), otherwise to the empty field
  in that workspace, instead of the workspace page.
- **Phone waiting row.** On a phone, the new shell shows a row above the field
  saying how many conversations wait and opening their list; the list opens
  any waiting conversation. Desktop keeps the rail and the existing
  next-waiting row.
- **Conversation opened by arrival.** Arrival is recorded as the person's
  action of arriving, not as opening the conversation: the read-position
  work's window-use rule is respected, and arriving alone does not mark its
  rows read.
- **First message without a workspace.** The empty new conversation accepts a
  first message with no workspace, creates `muistiinpanot` through the existing
  workspace API, and starts the conversation there. If the workspace cannot
  be created, the message stays in the field.
- **Notices and guest.** The old front page's whole-server notices (archive
  completeness, the workspaces catalog, and the worktree rule) are items in
  the top bar's bell behind the switch. A guest without an AI account is taken
  straight to what was shared with them.
- **Rail and texts.** Behind the switch the old workspace list, old place rows
  and the *Etusivu* entry are gone from the rail; the server name goes to
  arrival; waiting rows name their workspace on the right. The strip shows no
  place as chosen inside a conversation or on the new conversation page, its
  place names stay whole at the meta type size, and a workspace's wait count
  keeps its number and word on one visible line with a non-breaking space.
  Texts that spoke of a front page are changed in Finnish, US and UK English,
  Japanese, Simplified and Traditional Chinese, including the Explain cards.

## Proof

- Web static, unit and component checks: `350` files, `3055` tests passed
  (`./scripts/test-focused.sh --area web`, 83 s, umask 077). The first run
  failed the type-scale test because the strip labels had been set to 10px;
  the labels now use the meta size and the strip is 76px, and the type-scale
  test passes with `newShellText.test.ts` locking the non-breaking wait count.
- Focused browser checks:
  - `arrive-where-you-were.spec.ts`: 8 passed (53 s) — arrival memory and new
    tab/other computer, archive to next waiting or empty field, phone waiting
    row, first message creates `muistiinpanot` and stays on failure, notices in
    the bell, no old rail, no chosen strip place, worktree rule in the bell,
    not marked read on arrival, and a guest with no AI arriving at what was
    shared.
  - `first-message-close.spec.ts` with the switch off and on, and
    `new-conversation-plus.spec.ts`: 6 passed (34 s).
  - `lab-workspaces-page.spec.ts --tag "with the switch off nothing changes"`:
    1 passed (15 s).
  - `windowUse.test.ts` and `newShellText.test.ts`: passed.
  - Mutation proof for arrival-not-read: removing `markArrivalOpen()` from
    App's arrival path made "a conversation opened by arrival is not marked
    read by the click that arrived" fail (`Expected: "search159-reply",
    Received: "return000"`); restoring it passed again. The first run also
    caught a same-millisecond race in `windowUsedWithin` (`>=` became `>`),
    now covered by the unit test.
- Walkthrough with the switch on at 1440 and 390 px, fi and en, light and dark
  (arrival and workspaces pages, plus a conversation at both widths), and with
  the switch off at 1440 and 390 px: screenshots in
  `~/.local/state/oh-conductor/shots/arrive-where-you-were/`. Inspected: the
  phone has the plus in its upper corner and the page/conversation title, the
  strip shows no chosen place in a conversation, English strip labels stay on
  one line, and the switch-off front page and rail are unchanged.

## Limits

- The remembered conversation is per browser and per person, so a different
  computer or a cleared browser starts with an empty new conversation, as the
  chosen version specifies.
- A guest with no AI account still knows their chosen shell because the
  session names them while the snapshot is unavailable; with the switch off
  the existing onboarding and front page stay unchanged.
- If a hidden note workspace with confirmed files already exists, the first
  message reuses it (the existing Start's rule) instead of creating a second
  `muistiinpanot`.
- The walkthrough ran against the synthetic host; the quick-choices route was
  answered with an empty list for clean screenshots. A live installation walk
  remains for trial.

## Review fix (finding 6)

Arrival now waits for the initial quick-choice read, or its failure, before
choosing the workspace of an automatic new conversation. The hook exposes
whether the reply belongs to the current person (`loaded`), so an initial
`loading: false` render cannot race ahead, and a failed read proceeds with the
fallback workspace choice. A remembered conversation still opens immediately
without waiting for quick choices.

Proof: the new `@arrival-default` browser case in
`web/tests/arrive-where-you-were.spec.ts` holds the quick-choice reply after the
snapshot arrives and expects arrival to open the saved default workspace once it
is released. It failed before the fix (arrival opened the first workspace in the
snapshot list) and passes after it. The full focused web run passed (350 files,
3059 tests).

Limits: none beyond the existing quick-choice read; if the request never
answers, automatic new-conversation arrival waits for the same request rather
than guessing a workspace. A remembered conversation remains reachable.

Decision for later review: waiting is expressed as an explicit `loaded` flag on
the hook (reset on each read and tied to the current identity) instead of
testing `loading`, because `loading` starts false before the first effect runs
and cannot distinguish an unanswered read from a failed one. A failed read is
treated as settled so arrival can proceed with the existing fallback.

Review this first: `useWorkspaceQuickChoices.ts`'s `loaded`/`loadedFor` state
across identity and visible-workspace changes, and the arrival effect's order
between the remembered-conversation branch and the quick-choice wait.

## Decisions for later review

- **The remembered conversation is per browser and per person.** Choice:
  `localStorage` under the person's identity. Alternative: the person's daemon
  (another computer would then also remember). Why: the chosen version 3
  explicitly remembers in the browser; a new computer starts at a new
  conversation.
- **Arrival to a gone or archived conversation falls back to a new field.**
  Choice: validate the remembered conversation against the snapshot before
  opening. Alternative: open the address anyway and show a missing page. Why:
  arriving must not land on a deleted or archived conversation.
- **First workspace name.** Choice: `muistiinpanot` on the first message, via
  the existing workspace create API. Alternative: ask for a name first. Why:
  the round's chosen rule lets the first message create the workspace without
  a separate setup step.
- **Server notices in the bell.** Choice: reuse the existing bell items, with
  the worktree rule's own controls as a custom item. Alternative: a new
  notices page. Why: the bell already holds account- and server-wide
  conditions and is present on every view.
- **The session names the person while the snapshot is unavailable.** Choice:
  fall back to the session's `webIdentityId` until the snapshot names the same
  person. Why: a guest without an AI account has no snapshot, and without an
  identity their confirmed `new-shell` preference could not be read.
- **The strip is 76px wide and labels stay at meta.** Choice: widen the narrow
  strip instead of shrinking its place names. Why: the type scale forbids
  smaller text, and *Workspaces* did not fit whole at the old width.

## Review these first

- `web/src/app/App.tsx`: arrival effect and archive departure, especially the
  interaction with pending first-message recovery, sign-in/out and Settings
  close.
- `web/src/app/newShellNotices.tsx` and `WorktreeRule.tsx`: the moved server
  notices and the bell's custom item.
- `web/src/app/GuestArrival.tsx`, `arrival.ts`, `windowUse.ts` and
  first-workspace creation: ordering of received shares, creation failure
  leaving the message in the field, arrival-not-read, and the `new-shell`
  switch off path.
- `web/src/app/BrowserConversation.tsx`: the phone waiting row and its list.
- `web/src/components/NewShellPlaces.css`: the 76px strip and its meta-size
  place names.


## Independent review finding fixed: first message with no workspace

Finding 5 of the independent review found that the no-workspace first message never persisted its creation record, lost the message when the tab closed during conversation creation, and on a failed send opened the empty conversation with the text stranded under the placeholder draft.

Now the starter records the attempt with its command ID, model choice and `creation_key` before creating, binds the real workspace once it exists, adopts the held message into the conversation before navigating, and lets the ordinary conversation path send it. Later edits made while creation is pending are kept as the conversation's draft, and without a proven conversation the words return to the workspace's new-conversation draft (or `/workspaces/first` when no workspace exists) with nothing sent. Pre-upgrade markers are handled the same safe way. See `issues/trial-0127-second-small-findings/result.md` for the full proof and decisions; the new `web/tests/first-message-close.spec.ts` no-workspace case passed, `arrive-where-you-were.spec.ts` passed all 9 cases, and the four new starter tests failed before the fix.

## Second review fix (finding 3)

- **A stalled quick-choice read no longer blocks arrival (finding 3).**
  Confirmed in `useWorkspaceQuickChoices.ts` and `App.tsx`: `loaded` became
  true only on resolution or rejection, and the hook's controller only
  aborted on effect cleanup, so a hanging request or reply body left `/`
  waiting indefinitely. `loadWorkspaceQuickChoices` now has a 5-second
  deadline covering both the fetch and its reply body; on timeout it rejects,
  so the hook takes its existing failure path and automatic arrival opens a
  new conversation with the fallback workspace. Unit cases in
  `workspaceQuickChoices.test.ts` (hanging request and hanging reply body)
  failed before the fix (test timeout) and pass after it; browser case
  `@arrival-default arrival opens a new conversation when quick choices never
  answer` passes after the fix.

Decision for later review: the deadline is 5 seconds and the failure is
treated as an ordinary read failure rather than retrying; a remembered
conversation still opens without waiting for quick choices. Limits: the
stalled request may remain open on its abort controller in the browser until
cleanup; its result is ignored.

Review this first: `web/src/app/workspaceQuickChoices.ts`
`loadWorkspaceQuickChoices`'s timer/abort race and the unit and browser cases
above.

Final focused checks after rebase: `@arrival-default` browser cases 2 passed
(quick choices stalled and quick choices loading); web typecheck passed; the
full focused web command was blocked by main's pre-existing biome lint in
`web/src/app/SwitcherHost.tsx`; the direct web suite passed 353/354 files
with one unrelated `HistoryView` hook timeout that passed on rerun.

## Trial follow-up: the phone's waiting row

The waiting count and its list now sit under the conversation header. The
390 px geometry check failed before the change: the row ended at y=729 while
the conversation timeline started at y=83.75. After rebasing, the Chromium
case passed three times, including opening the list and following a waiting
conversation. Finnish and English captures at 390 px show the count under
the header and the 1440 px controls show the unchanged desktop rail.

**Decisions for later review:** Move the existing row rather than adding a
second header control: the desktop rail, visibility rules and list links stay
as they were. Review the conversation-frame placement and the height cap of
the open list, especially when a phone has little vertical space.

The all-switches journey sometimes reached a conversation with nobody else
waiting. With the original bottom row restored, the same failure reproduced:
the intended archive target was still active and the helper had archived a
seeded wait. The retry now returns to its original target rather than acting
on the optimistic next view. The journey checks the archive request and both
surviving waits before its unchanged row visibility assertion. With the
previously failing reply-jitter seed, the corrected journey passed three
times each at 1440 and 390 px.
