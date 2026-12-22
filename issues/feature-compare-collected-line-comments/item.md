---
created: 2026-12-16
updated: 2026-12-22
type: feature
reporter: jari
status: testing
priority: normal
lane: line-comments-proto
preparation: ready
---

# Collect line comments into one request to the agent

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) let the person mark several places in a change, such as diff lines or text, and send them to the agent as one message. That way the person does not have to describe the locations in prose. Open Habitat already shows a turn's changes and can open a line in the editor, but it has no way to collect line comments into one request. Three of the four can also point at a place on a web page.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: what a comment attaches to (a diff line, a file line, a text span, a page element); whether it stays valid when the agent keeps editing; and how the collected request is shown and sent.

## Decisions

### 2026-12-21T20:38:52Z · @jari

Jari 21.12.2026: prototype this. Round 1 scoped to the lines of a visible change (the turn's changes view).

### 2026-12-22T12:36:24Z · @conductor

Jari 22.12.2026 on round 1: direction 3 Katselmointi is the only right option (changes open beside the conversation, comments in the margin; on a phone full screen, one comment at a time). Not Diffissä or Kentässä. Conductor defaults for the round's open questions, for later review: a comment may target a range of consecutive lines; a comment whose line changed is sent as it is with both versions shown (it never blocks sending); unsent comments persist with the conversation's draft. Next action: implement the first slice behind its own experimental switch.

## Comments

### 2026-12-21T20:54:04Z · @prototype-worker

Prototype round 1: `design-system/prototypes/rounds/2026-12-21-rivikommentit-1` (`NOTES.md` has the trade-offs, recommendation and questions). Axis: where comments are collected before sending.

1. Diffissä: written under the line; a send bar at the bottom of the Muutokset card.
2. Kentässä: a pressed line becomes a numbered place in the message field; sent with the normal send button. **Recommended.**
3. Katselmointi: the changes open beside the conversation with comments in the margin; full screen with one comment at a time on a phone.

Shared by all three: the sent message lists the places by file; a line that changed before sending is marked with both versions and can be moved to the current line, but does not block sending; after sending, each place says whether its line changed.

Questions for Jari: one line or a range of lines; may a stale comment be sent as it is; do unsent comments persist with the draft.

Implementation needs line numbers, which the production diff does not show, and a composer that can send places without text.

Build: `node design-system/prototypes/build-round.mjs rounds/2026-12-21-rivikommentit-1`, output in the untracked `design-system/prototypes/dist/2026-12-21-rivikommentit-1/offline.html`. Captures (7 states, 3 directions, light and dark, 1440 and 390 px) and a copy of the page: `/var/tmp/agent-keep/line-comments/`.

### 2026-12-22T13:20:32Z · @review-worker

The first slice is ready to try on a test build. In **Asetukset › Kokeelliset ominaisuudet**, turn on **Muutosten katselmointi** (off by default). In your own Git workspace, let a Pi turn change a text file and finish. Under that reply, open **Muutokset › Katselmoi**. Use a turn with captured changes so numbered lines are available.

Select a line, write a comment and add it. For a range, select the first line, press **Valitse riviväli**, and select the last line on the same side of the change. Reload in the same tab and reopen Katselmoi: both the saved comments and any unfinished comment text should still be there. On a phone, use the arrows to switch between comments. To try the stale state, edit a commented line in the file and reopen the same review. It shows the original and the current text; **Siirrä nykyiseen kohtaan** adopts the current quote, or leave the comment as it is. With the agent idle, **Lähetä kommentit** sends one message even if **Yhteinen viesti** is blank. It does not consume your separate conversation draft.

Verified through the synthetic host at 1440 and 390 CSS pixels. See [result.md](result.md) for the line-number decision and scope. Next slice: show what changed at each quoted place **after** the review message was sent.
