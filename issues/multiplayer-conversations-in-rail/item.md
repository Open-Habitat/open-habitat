---
created: 2026-12-07
updated: 2026-12-24
type: feature
status: open
priority: normal
related: ['@multiplayer-own-conversation-kind']
provenance: maintainer
preparation: pending
lane: multiplayer
---

# Show joined multiplayer conversations in the normal rail

## Description

Keep pending invitations in Shared with you. Once joined, show the conversation once in Your turn, Running or Quiet like other conversations, with its title and a recognizable multiplayer icon. Check owner and participant views, desktop and phone.

## Decisions

### 2026-12-09T03:54:51Z · @jari

(via conductor) Jari 9.12., rail round 1: direction 3 Vuorossa (an invitation is a Sinun vuorosi row). Joined multiplayer conversations live in the ordinary sections with the other conversations; their state is shown by iconography. A separate multiplayer button among the rail's top buttons (beside Home and the others) only if management turns out to be needed. Riff this direction once more before moving on: the states not yet handled (a new invitation not yet opened, does it need its own state), avoiding spam to people, and row actions on hover or a row menu: decline an invitation, leave a conversation. Basic functionality first.

### 2026-12-09T04:21:04Z · @jari

(via conductor) Jari 9.12., rail round 2: all A. Marks: A Kuvake ja luku (a multiplayer glyph and a count; who only in the description). An unopened invitation is a bold row in Sinun vuorosi, no own mark; no spam folding until it actually happens. Row actions: one hover button and long press on the phone. No Moninpelit place now. The rail design is settled; implementation follows with the other multiplayer areas.

## Comments

### 2026-12-24T03:20:30Z · @audit

8a4874493 settled the rail design and dd7607ba4 supplies faces, but App.tsx still mounts SharedWithYouRail separately. Put invitations in Your turn and joined conversations once in the normal sections. Verify the glyph, count, hover action and phone long press for both roles.
