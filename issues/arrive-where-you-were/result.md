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
  arrival. Texts that spoke of a front page are changed in Finnish, US and UK
  English, Japanese, Simplified and Traditional Chinese, including the Explain
  cards.

## Proof

Filled in after the focused checks and the walk through the shell.

## Limits

- To be filled in after the walk.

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

## Review these first

- `web/src/app/App.tsx`: arrival effect and archive departure, especially the
  interaction with pending first-message recovery, sign-in/out and Settings
  close.
- `web/src/app/newShellNotices.tsx` and `WorktreeRule.tsx`: the moved server
  notices and the bell's custom item.
- `web/src/app/guestArrival.tsx` and first-workspace creation: ordering of
  received shares, creation failure leaving the message in the field, and the
  `new-shell` switch off path.
- `web/src/app/BrowserConversation.tsx`: the phone waiting row and its list.
