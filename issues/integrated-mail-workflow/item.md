---
created: 2026-12-07
updated: 2026-12-23
type: feature
status: deferred
priority: normal
provenance: maintainer
---

# Design an integrated email triage and reply-drafting workflow

## Description

Explore first-class email views in Open Habitat. The initial idea is a panel opening on the **right** with a list of unprocessed emails, and a task-like workflow: a message is in the inbox, archived, or has a reply being drafted. These are starting points for the interview, not a finalized state model.

Reply drafting is central. Use [Draftmux](https://github.com/raine/draftmux) as a reference for editing and refining a draft with an agent alongside a live preview. Ask which parts of that experience matter for email before selecting a design.

## Next action

Run a dedicated discovery session with the maintainer. The agent starts by interviewing the maintainer about their idea, using a concrete email example to understand how triage, archiving, drafting and returning to unfinished work should feel. Record the agreed workflow before proposing a prototype or starting implementation. No implementation or autonomous research round now.

## Decisions

### 2026-12-08T06:41:44Z · @maintainer

Discovery session, first answers from the maintainer.

Vision: all email can be handled inside Open Habitat without switching to a mail client.

Baseline capabilities:
- a list of received messages per mailbox (one inbox per account);
- an AI-drafted reply that the person can have rewritten or edit by hand, and then send from Habitat;
- the agent is kept informed throughout: it knows what the person is looking at and doing in the mail view.

Reference: HEY (37signals). Concepts worth mapping: Imbox vs. Feed vs. Paper Trail (separating mail from people from newsletters and receipts), the Screener (here the agent's own classification can play that role), Reply Later and Set Aside piles, and Focus & Reply (answer the Reply Later pile one message after another), which fits a queue of agent-prepared drafts.

The maintainer wants a general-level prototype of this direction; the layout question (where the agent conversation sits relative to the mail view) is the next open point.

### 2026-12-08T13:34:59Z · @maintainer

Round 1 decision: the mail view is a panel beside an ordinary conversation (direction 1, Paneeli). The conversation is where the agent is steered.

Inside the panel, the way mail is gone through is the next open axis: the queue (one card at a time) and the per-draft Draftmux-style editing from directions 2 and 3 are candidate modes within the panel, not alternatives to it. Round 2 compares those modes with the panel fixed.

### 2026-12-09T03:37:03Z · @maintainer

Round 2 decision: the panel has two views, not one mode chosen from list / queue / draft desk.

1. A message list. It is adaptive: its content is whatever set of messages the person and the agent are currently looking at. Examples: the results of a search the person asked the agent to run on their mail, or the unhandled messages that arrived in the inbox in roughly the last 12 hours. Messages can be looked at here, but it is not the editing view.
2. A draft view for one message. It is only for working on the reply to that message; there is no browsing of other messages in it.

The panel is driven by the agent as well as the person, so the agent's work is visible and can be followed: when the agent starts going through messages it opens the panel with the relevant list, and its acts show up live (for example, a message it archives disappears from the list).

Round 3 prototypes this two-view panel with the agent driving it.

### 2026-12-23T19:14:38Z · @conductor

Jari 23.12.2026: paused until a customer needs it.

## Comments

### 2026-12-08T08:10:06Z · @worker

##### Decisions for later review

Prototype round 1 (`design-system/prototypes/rounds/2026-12-08-sahkoposti-1/`) settled these product points that the brief left open. Each is visible in all three directions and can be changed.

- View events do not start an agent turn. Each act in the mail view (select, account switch, archive, move to a pile, hand edit, send) is appended to the conversation as a quiet "Näkymästä agentille" line and reaches the agent with the person's next message. A "Agentti näkee" line above the field states the current selection. The line is the information the agent receives, not a summary of it.
- A hand edit is reported once, when editing ends (Valmis, or leaving the field in direction 2), not on each keystroke.
- A rewrite instruction is applied to the current draft text, so hand edits survive a rewrite.
- Sending is a two-step act inside the view: Lähetä… opens an inline confirmation naming recipient address and sending account; Lähetä nyt sends. A sent message is archived and leaves the list. Archive and pile moves are undoable from a toast; sending is not.
- Vastaa myöhemmin and Tallessa are assumed to be the mail provider's own folders/labels, so no Habitat-side store is needed and the state matches any other mail client.
- The agent's sorting (Ihmisiltä / Uutiskirjeet / Kuitit) is shown as the agent's: newsletters and receipts are collapsed groups marked "agentin lajittelema" with an Arkistoi kaikki action; the agent does not archive them on its own.
- Mail has its own Posti row in the rail under Etusivu, with a count of unhandled messages from people; the mail agent is an ordinary conversation ("Postin läpikäynti").
- Direction 3's queue spans both accounts (account shown on the card), drafts first; when it empties it offers to go through Vastaa myöhemmin the same way. The inbox list stays behind a Saapuneet segment.
- Brief asked for the old `app = true` frame; the round is a TSX round (the library's current form for `build-round.mjs`/`check-round.mjs`) and draws Habitat with the production shell components instead.

### 2026-12-08T13:57:08Z · @worker

##### Decisions for later review

Prototype round 2 (`design-system/prototypes/rounds/2026-12-08-sahkoposti-2/`) settled these product points that the brief left open. Each can be changed.

- The list is a second mode of the panel in every direction (Lista in Jono, Kaikki viestit in Luonnospöytä), because finding an old message, the Tallessa pile and the agent-sorted newsletters and receipts need a list. The real choice is the panel's default mode; a message opened from the list opens in that direction's own form.
- In Lista the chosen message and its draft open under its row instead of replacing the list, so the reader keeps their place.
- On a phone the panel must not hide steering. Each direction solves it differently: Lista keeps the covering panel but docks the agent's latest reply and "Ohjaa keskustelussa" at its foot, and pins the steered message with its draft in the conversation; Jono drops the panel and shows the card as a resizable sheet between the thread and the field; Luonnospöytä keeps the conversation's field under the draft and quotes the changed paragraph in the agent's note.
- The agent's latest rewrite is shown in the draft: changed paragraphs highlighted in the preview, removed ones counted, and the agent's explanation above the draft. A hand edit clears the highlight, since it describes only the agent's latest change. This needs the previous draft text and the agent's reply, both already part of the conversation, not a new store.
- Luonnospöytä has no per-draft thread; instructions come from the conversation so the agent stays one (as the brief asked).
- The rail's Posti row is assumed to open the Postin läpikäynti conversation with the panel open, not a separate mail page.

Evidence (outside git): check-round captures for all directions, both themes, 1440 and 390 px were written to a scratch directory and are reproducible with the round's check command; a selection plus phone-only interaction captures are in `/var/tmp/agent-keep/integrated-mail-workflow-round-2/` on the worker host (PNG; the AVIF script only accepts paths inside the repository).

### 2026-12-09T03:58:22Z · @worker

##### Decisions for later review

Prototype round 3 (`design-system/prototypes/rounds/2026-12-09-sahkoposti-3/`) settled these product points that the brief left open. Each can be changed.

- When the person asks the agent to go through the mail, the agent archives noise (newsletters, ads, receipts) itself; each direction makes that undoable in its own way (row Peru, group restore, or a later request). This reverses round 1's "the agent never archives on its own" for an explicit pass only.
- The "unhandled, last 12 h" set is the inbox messages of both accounts that arrived in the 12 hours before the request and are still unhandled. Its heading shows a counter of what remains of the set (`4 / 11`), so the agent's progress and the person's own acts are visible in one place.
- A search result shows archived and answered messages too, with their folder state. It replaces the list set, and one press returns to the unhandled set with its remaining count.
- After sending, the panel returns to the list the draft was opened from.
- The agent's change marks are drawn under the always-editable text (a mirrored layer), so the draft view needs no separate preview. A hand edit clears them.
- The account switch and the Vastaa myöhemmin / Tallessa tabs were dropped from the panel, because the list is now a set chosen in the conversation; a pile is one more set the agent can show.
- Reading a message in the list opens it under its row with Reply / Archive; there is no separate reading view. The draft view also offers "Arkistoi vastaamatta".
- In Kohdistus "elsewhere" means the person opened a draft view or a list set other than the one the agent is working on. The agent then offers the draft instead of switching, and its closing message says so.
- The agent's closing summary in the conversation is the same ordinary text in every direction; the directions differ only in the panel.
