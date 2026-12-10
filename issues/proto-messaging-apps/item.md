---
created: 2026-12-08
updated: 2026-12-10
type: task
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/proto-messaging-apps
lane: unlaned
preparation: pending
---

# Prototype: WhatsApp and Signal in Habitat

## Description

Maintainer request 8.12.: take WhatsApp and Signal forward with a prototype round, based on the research in whatsapp-integration and signal-integration. One round shows both apps with a shared pattern: connecting the account (linked device), what conversations the agent sees, how messages flow in and out of a Habitat conversation, what the agent may do without asking, and disconnecting.

## Decisions

### 2026-12-10T17:48:53Z · @maintainer

WhatsApp and Signal work on the same principle as email (integrated-mail-workflow): messages are handled in an ordinary conversation with the same two-view panel, the agent drafts and nothing leaves without approval. This goes ahead now, not after multiplayer. Round 1's part-3 directions are replaced by this model; round 1's connect flow stays. (Relayed by the conductor in the round 2 brief.)

### 2026-12-10T18:05:24Z · @jari

(via conductor) Jari 10.12.2026 on round 2: no message-handling UI yet. It is enough that the agent can read and send WhatsApp and Signal messages; the only interfaces needed now are setup (connecting the account) and settings. Round 2's panel directions are parked. Next: architecture and implementation plan (messaging-apps-implementation).
