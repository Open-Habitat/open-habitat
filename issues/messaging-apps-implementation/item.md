---
created: 2026-12-10
updated: 2026-12-24
type: feature
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/messaging-impl
lane: unlaned
preparation: ready
related: ['@messaging-companion-foundation', '@messaging-settings-link-flow', '@messaging-signal-linked-device', '@messaging-whatsapp-linked-device']
---

# WhatsApp and Signal: agent reads and sends; setup and settings only

## Description

Maintainer 10.12.2026 (proto-messaging-apps): the agent reads and sends WhatsApp and Signal messages through its tools; no message-handling UI yet. The only interfaces now are setup (connecting the account as a linked device, from prototype round 1 `design-system/prototypes/rounds/2026-12-08-viestisovellukset-1`) and settings (which chats the agent sees, disconnect). Research: `whatsapp-integration`, `signal-integration`.

## Decisions

### 2026-12-10T18:21:48Z · @jari

(via conductor) Jari 10.12.2026 on ADR 0043: no operator-enrolled client certificate; do not make this needlessly complex. Link management, settings and send use the same Habitat session protection as the other integrations' connect flows. Signal first.

### 2026-12-10T18:52:34Z · @conductor

Conductor 10.12.2026, applying the maintainer's 'no needless complexity' and 'the agent reads and sends': sending is an ordinary agent tool of the person's own agent, with the same authority as the existing Microsoft mail send tool. No gateway-authoritative turn-admission permit and no turn-placement proof. Recipient limited to chats the person chose in settings. ADR 0043 is amended accordingly in messaging-companion-foundation.

## Comments

### 2026-12-24T03:20:31Z · @audit

7f8cd662e and 70c9621ef implement the Signal side alongside the companion and selected-chat relay. Qualify Signal live, register usable tools in Pi and build and qualify the WhatsApp adapter separately. No inbox UI is required.
