---
created: 2026-12-11
updated: 2026-12-11
type: bug
reporter: jari
status: testing
priority: high
provenance: chat
source_ref: chat:pi-conductor/2026-12-11/signal-picker
lane: unlaned
preparation: ready
commits:
- hash: b21f8f0fd
  summary: Sync and sort the Signal chat picker
---

# Signal chat selection lists bare phone numbers without names under walls of text

## Description

Maintainer 11.12.2026, live Signal smoke on the test installation: linking worked, but the chat selection is unusable. It lists every contact as a bare phone number with no name in a long checkbox list under three paragraphs of warning text; a person cannot find the chat they want. Expected: chats shown by name (the contact name synced from the phone, else the Signal profile name, the number only as a last resort), the person's recent conversations first, searchable, and far less text.
