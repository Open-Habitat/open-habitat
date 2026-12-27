---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01matwwx3szmde6kt2vcjwafdw/green-bar-flicker
originating_run: 01matwwx3szmde6kt2vcjwafdw
originating_run_kind: spinoff
lane: unlaned
collision: [web/src/app/conversationStore.ts]
preparation: ready
---

# The green next-waiting strip flashes repeatedly after sending

## Description

A recording from an installed site running v0.1.26 shows the green “Sillä aikaa / Avaa seuraava” strip above the editor flashing nine times in 0.90 s after sending, then staying visible. Another send shows one 68 ms gap. The slot stays put; the editor and adjacent chips do not jump. The intervening conversation switch shows the unread divider once, not repeatedly.

## Reproduction and cause

With another conversation waiting and the draft empty, a direct send reserves the slot. Acceptance opens it. Returning to a running conversation can open the same window on its first fresh status. A pending `command.changed` makes `ConversationStore.notifyStatus` mark status stale and start a read. The active view also refreshes (`useConversation`). If its `applyStatus` wins, it clears stale and increments the version. The slower store read sees a changed version and calls `notifyStatus` again, marking even the new status stale. Each stale edge can trigger another active refresh. `useNextWaitingWindow` gates `open` on `!stale` but keeps `reserved`; `NextWaitingRow` becomes hidden and inert, then visible on each fresh result.

A scratch component test on v0.1.26 and ca0045de9 mounted the real store, window hook and dock for both entry paths. Route one pending event, apply a fresh running status before resolving the store read, repeat that ordering three times, then let the store catch up. The same row toggles `data-reserved` off/on repeatedly on both versions. The recording establishes the visual sequence, not HTTP ordering. The read-position rewrite does not change this path. This shares the stale-status trigger of `send-message-flicker`; the prior control fix and `conversation-open-send-flicker` space reservation do not preserve strip visibility.

## Next action

Add a controlled crossed-read regression that distinguishes a newer applied status from another invalidation when the store read finishes.

## Acceptance

- After acceptance or a fresh working arrival, repeated crossed reads for the same turn neither flash the strip nor shift the stream. Check visibility, not just geometry.
- A real newer invalidation still gets checked. Do not enable unsafe actions while stale or show the offer before confirmation. Confirmed settlement, a nonempty draft or no other waiting conversation still removes the offer.
