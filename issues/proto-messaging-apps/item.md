---
created: 2026-12-08
updated: 2026-12-23
type: task
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0812/proto-messaging-apps
closed: 2026-12-23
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

## Comments

### 2026-12-21T21:18:54Z · @agent

No round 3 drawn: the question is decided, and the UI that was kept is in the code. Recommend closing this issue; closing is left to Jari.

- **Choice:** Jari's decision of 10.12. above. There is no message-handling UI yet; only setup and settings are needed. Round 1's connect flow stays, and round 2's directions (Luettu, Vastattu, Arkistoitu) are parked. The round 3 proposed in `result.md` belongs to that parked panel, so drawing it would reopen the decision. Nothing found in the issues or git history reopens it.
- **Setup and settings, built:** @messaging-settings-link-flow (`ef8c103ae`, `f29915a41`). `MessagingSettings.tsx` under Tiedot agenteille › Viestisovellukset has the QR code with expiry and New code, chat selection, relink, the unavailable and operator-action states, and confirmed disconnect.
- **Chat selection, later rounds:** Rivillä and Kaikki osumat were chosen on 15.12. in @signal-chat-picker-numbers-no-names and built in `55c68b49e` (@signal-picker-rivilla-all-matches, status `testing`).
- **Changed from the rounds, as built:** the agent sends to selected chats without an approval card (decision of 10.12. in @messaging-apps-implementation). Selected chats is the only reading level, and groups cannot be selected. The prototypes' approval cards, reading levels and selectable groups are therefore not to be restored from this issue.
- **Remaining work, not a design question here:** Signal is offered only where the operator has installed signal-cli, and its live check is in @messaging-signal-linked-device. The agent's tools are not yet registered in Pi (@messaging-pi-entry). WhatsApp has no adapter (@messaging-whatsapp-linked-device); its same-phone linking by number is drawn in round 1 but not built, so keep that round until then.

This was checked from code, issues and git history; Settings was not rendered again.

### 2026-12-23T19:14:31Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.
