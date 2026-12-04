---
created: 2026-12-04
updated: 2026-12-04
type: bug
reporter: jari
status: testing
priority: normal
provenance: maintainer
lane: rail-archive-flash
lane_seq: 1
preparation: ready
---

# An archived conversation flashes back into the rail for a moment

## Description

## Description

Maintainer report (4.12.2026, a pilot installation): after archiving a conversation, it leaves the rail, but then appears in the rail's left list again for a moment and disappears ("flashes"). Annoying every time a conversation is archived.

Likely a refresh racing the optimistic removal (a list read or event that predates the archive re-inserts the row until the next read). Find the actual cause.

## Quick Test

Archive a conversation from its row and from the conversation's menu, also under a slow server and with several conversations archived in a row: the row leaves once and never comes back.
