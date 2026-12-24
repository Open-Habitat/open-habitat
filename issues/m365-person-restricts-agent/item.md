---
created: 2026-11-29
updated: 2026-12-24
type: task
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-2911/ms-person-restrict
lane: unlaned
preparation: ready
---

# Microsoft: can a person restrict their own agent below the administrator's consent?

## Description

The maintainer, 29.11.2026: could the Microsoft integration work so that the organisation's administrator consents to the permissions much as now, but each person can then restrict their own agent, so that some API calls are blocked for that agent in software? Is that possible?

Research question first (no implementation): how far today's levels (separate Entra applications per level, `--enabled-tools`, the permission hook) already go, what a per-person restriction on top of an administrator-consented grant would look like, what it can and cannot guarantee (the token still carries the consented scopes), and how it would appear in Settings.

## Decisions

### 2026-11-29T19:21:54Z · @jari

(via conductor) Jari 29.11.2026: wants a prototype of the Settings view for the personal restriction, and asks whether the token bypass can be made at least one step harder (research follow-up).

### 2026-11-29T19:26:36Z · @jari

(via conductor) Jari 29.11.2026: consider a security model where the agent never reaches or sees the tokens at all: calls go through a separate process, Unix user or a separate server/container (podman?). Design it (architecture and consequences first).

### 2026-11-29T19:40:07Z · @jari

(via conductor) Jari 29.11.2026: the four recommendations in research.md are accepted (A on the existing apps with their grant ceilings; per-connection groups, existing selections preserved, opt-in for new groups; guarded worker calls fail closed until a browser confirmation route exists; no app merge now). Token isolation (the agent never sees tokens) is a future, not-yet-planned capability, not part of this work. A prototype of the Microsoft permissions settings is needed in any case.

### 2026-11-29T19:57:51Z · @jari

(via conductor) Jari 29.11.2026 (prototype round 2): direction Ikkunassa. The view itself is still heavy with that many rows; lay them out more cleanly. Next: round 3 within Ikkunassa.

### 2026-11-29T20:17:14Z · @jari

(via conductor) Jari 29.11.2026 (round 3): Nipuittain (read / write / send-and-share bundles) is what he wants in the restriction window. But what he asked to shorten was the Microsoft account card in Settings › Integrations itself (service rows with long descriptions, repeated 'Agentit käyttävät tätä taidon personal-data kautta', Toimii/Tarkistettu on every row, the Agentin käyttö row). Next: round 4 on that card.

### 2026-12-01T05:40:29Z · @jari

(via conductor) Jari 1.12.2026 (round 4): direction Merkit for the account card, with round 3's Nipuittain as the restriction window. Drop the caveat sentence ('Rajaus ei estä agenttia, joka lukee kirjautumistiedot kotihakemistostasi') from the card, and do not add such caveat sentences across the UI: there would be no end to them. Next: implementation.

### 2026-12-21T20:23:14Z · @jari

Jari 21.12.2026: yes, a person may restrict their own agent below what the administrator has consented to.

## Comments

### 2026-12-24T03:20:31Z · @audit

9f77ed554 and 1d375031c implement personal file, mail and draft restrictions under ADR 0049. Continue through m365-agent-permissions rather than implementing a second filter: uploads, calendar, contacts, Teams, folder scope, approval and send plus a real-tenant trial remain.
