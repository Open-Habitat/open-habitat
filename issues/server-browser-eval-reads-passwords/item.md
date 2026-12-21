---
created: 2026-11-28
updated: 2026-12-21
type: bug
reporter: jari
status: wontfix
priority: high
provenance: chat
source_ref: chat:conductor-2711/eval-passwords
lane: unlaned
preparation: pending
closed: 2026-12-21
---

# Server browser: agent eval can read password field values

## Description

Jari 28.11.2026: in the signed-in server browser, the agent must not be able
to read the values of password fields (`input[type=password]`, and fields the
person typed a password into) through `open-habitat agent browser eval` or
the other read verbs (`text`, `screenshot` already shows masked dots). The AI
must not see passwords the person typed when they took control to sign in.
Agreed next action: implementation.

## Decisions

### 2026-12-21T20:23:14Z · @jari

Jari 21.12.2026: hypothetical risk; closed. The agent acts as the person in their own signed-in server browser by design. Reopen if an agent is observed exfiltrating a password field value or the server browser becomes shared between people.
