---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: open
priority: normal
preparation: ready
lane: transcript-thread-line-offer-card
---

# Transcript: thread line missing beside a view offer card under a work row

_Source: chat_

## Description

Observed on the test server (17.12.2026) in a conversation transcript. An agent turn's work row ("3 työkalua", collapsed) is followed by a view offer card that the turn produced. The card is indented as if it hangs from the work row's thread, but the vertical thread line that should run from the work row's marker down beside the card is missing, so the card looks shifted right for no reason.

Directly above, another turn's work row ("1 ajatus · 1 työkalu") followed by a "Muutokset TODO.md +3 −1" card draws the thread line correctly. The difference seems to be the kind of card that follows (view/file offer card vs. changes card), or the run-status row ("wait-oq4 · valmis · koodi 0 · agentille työn aikana") between turns.

## Acceptance Criteria

- [ ] Every card that belongs to a work row (changes, view offer, file offer, sent message row, other attachments) has the same thread line and the same left offset.
- [ ] A card that does not belong to a work row is not indented.
- [ ] Checked collapsed and expanded, desktop and phone, light and dark; a browser test covers a view offer after a collapsed work row.
