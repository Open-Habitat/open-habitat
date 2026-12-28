---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: jari
status: in-progress
priority: high
related: ['@server-browser-hard-to-find', '@shown-place-goes-unnoticed']
preparation: ready
---

# The way to the browser goes from the conversation when the turn ends

## Description

The maintainer, 28.12.2026, with a user in a real conversation (v0.3.0): the agent had used the browser, the card in the conversation had offered a button that opens it, and when the conversation went on the button was gone. He found the browser from the places strip instead. The card should keep the same button, so that the browser can be opened from there.

Traced in `BrowserTurnCard` (`web/src/components/ServerBrowser.tsx`): *Katso*, *Ota ohjaus ja hoida*, *Avaa* and *Anna takaisin* are drawn only while `state !== "done"`. When the turn ends the card becomes a record, "Selain · site · 1 sivu · 11.34–11.34", with nothing but its disclosure, although the browser and often the very page are still open. The record also keeps the green attention frame, which says that something waits there when nothing does.

It is the same difficulty as in `server-browser-hard-to-find`: people know the browser exists and do not find the way to it.

## Next action

A prototype round on how the way to the browser stays in the conversation.

## Acceptance Criteria

- [ ] After the agent's turn has ended and the conversation has gone on, the person opens the browser from the conversation with one press.
- [ ] The button says truthfully what opens: the page the agent left, the browser as it is now, or that it has to be started.
- [ ] A long conversation with many browser turns does not fill with buttons that all do the same.
- [ ] A finished visit does not look as if it waited for the person.

## Decisions

### 2026-12-28T12:39:18Z · @jari

28.12.2026, round 1: direction 2, **Uusin**, alone: only the newest browser card of the conversation has the button; older cards are records. No button in the message field. (The recommendation was the field together with the newest card.)
