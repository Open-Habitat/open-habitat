---
created: 2026-12-26
updated: 2026-12-26
type: improvement
reporter: jari
status: in-progress
priority: normal
related: ['@new-since-away', '@proto-new-since-away', '@agent-knows-read-state']
preparation: ready
lane: read-position
---

# What has been read on one computer is unread on another

## Description

The maintainer uses Habitat on several computers (observation, 26.12.2026). "N unread messages" is worked out separately on each, so on the second computer he has to go through the same messages he has already read on the first. His idea: when the conversation stands at a different place here, there should be a control of its own that moves down to where the new messages begin. He asked for a prototype.

## What the code does today

- The read position and the rows read are kept in `sessionStorage` (`loadProgress` and `storeProgress` in `web/src/app/useNewSinceAway.ts`). That is per browser tab: another computer, another browser and also a new tab on the same computer each have their own, or none, and a missing one is treated as a first visit.
- Which finished replies have been seen, for the marks in the rail, is kept in `localStorage` (`web/src/app/replySeen.ts`), per browser. Its comment says that the host keeps no read state and that a reply is marked once on each device.
- A shared read position therefore needs something the person's own daemon keeps. It would be a new stored fact and a contract, so an ADR comes before the implementation.

## Next action

Direction 2, *Paikallaan*, of `design-system/prototypes/rounds/2026-12-26-luettu-toisella-koneella-1` (decision below; its `NOTES.md` lists what the implementation needs). First a decision record for the read state the person's daemon begins to keep, then the server part, then the browser part, each landable by itself:

- What has been read is the person's and the same in every window; where a window stands is the window's own, and it never moves by itself.
- One button says how far one read elsewhere and how many are new, and goes to where the new ones begin.
- A message becomes read only in a window that has been used within the last minute, or at its next use. A conversation that opened by itself on arrival is not read by that alone (@first-conversation-hard-to-find).
- Nothing in the history is folded.

An independent review, because this adds a stored contract.

## Acceptance Criteria

- [x] A prototype round shows a conversation read on one computer and then opened on another, and the maintainer has chosen a direction.
- [ ] What has been read on one device is not offered as unread on another.
- [ ] From an older place in the conversation one gets with one press to where the new messages begin.

## Decisions

### 2026-12-26T15:32:36Z · @jari

26.12.2026, round 1: **Paikallaan** (the recommendation was *Siirtyy*), and without any folding, because folding would make the interface messy.

## Comments

### 2026-12-26T15:32:36Z · @conductor

Taken with the choice, open to the maintainer's change: the person's own daemon keeps what has been read, which the question named as needed by every direction; and *Palauta lukemattomaksi* comes along at once, as the round recommends, because a glance on the phone now marks a message read everywhere.
