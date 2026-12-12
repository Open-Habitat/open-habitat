---
created: 2026-12-09
updated: 2026-12-12
type: feature
reporter: conductor
status: wontfix
priority: normal
provenance: chat
source_ref: chat:conductor-0812/browser-secret-vault
closed: 2026-12-12
closed_by: conductor
---

# Research: a secrets vault the server browser can fill without the agent seeing it

## Description

Maintainer idea 9.12. (early sketch): a secrets library in Habitat where (a) the person can store passwords, (b) they can be used in limited contexts with the server browser (for example only on named sites), (c) a secret is filled in automatically there so that the agent never sees it, and (d) releasing it requires a passcode or similar (for example the person's passkey). Research first; no implementation.

## Comments

### 2026-12-09T19:48:27Z · @research-worker

The [research](research.md) separates vault release from account delegation: the recommended pilot keeps the resulting browser session isolated and only exposes a reviewed post-login operation. The feature remains open for the architecture decision.

## Decisions

### 2026-12-09T19:50:11Z · @jari

(via conductor) Jari 9.12.: not taken forward now; the research stays as the basis if the idea returns.

## Resolution

### 2026-12-12T09:12:02Z · @conductor

Triage 12.12.2026 (maintainer): closed; to be thought up again if needed.
