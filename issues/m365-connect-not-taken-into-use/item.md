---
created: 2026-12-17
updated: 2026-12-21
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
lane: m365-connect
preparation: ready
---

# Microsoft 365 connect: sign-in approved but the connection is not taken into use

## Description

Observed on the test server 17.12.2026 (pilot.1207 or later): connecting Microsoft 365 from Settings, Microsoft accepted the sign-in, but the dialog then shows 'Odottaa sinua — Microsoft hyväksyi kirjautumisen, mutta Habitat ei saanut uutta yhteyttä käyttöön. Yritä uudelleen. Jos sama toistuu, pyydä Habitatin ylläpitäjää tarkistamaan palvelimen loki.' The connection does not work. Expected: after an approved sign-in the account is connected and usable.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).
