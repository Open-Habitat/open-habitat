---
created: 2026-12-01
updated: 2027-01-01
type: task
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, conductor conversation
lane: unlaned
preparation: pending
commits:
- hash: 8c6a20af0
  summary: pin remote MCP outputs before catalog unification
- hash: b4aba5a9e
  summary: register remote MCP providers as catalog data
---

# Unify the API integrations into one standard way

## Problem

Open Habitat has many similar API integrations (Microsoft, Google, Atlassian
and Trello, Dropbox, DAV calendars/contacts, Apple, Gitea/GitLab code hosts,
IMAP/SMTP mail, IPRally in progress, Airtable designed), each built a little
differently: connect flows, credential storage and refresh, how the agent
reaches it (MCP areas, CLIs, synced files), guarded calls, Settings cards,
status and expiry, agent skill texts. Jari (1.12.2026): unify them, so there
is a standard way to build an integration; prototype what needs
prototyping; then build new ones (Airtable first) within it.

## Next

1. Decide the nine questions at the end of [design.md](design.md); 1, 2, 4
   and 5 shape the contract and card work, 8 is an authority change shared
   with `iprally-integration`.
2. Rounds 1–2 settled the card, list and phone menu. Round 3
   (`2026-12-21-integraatiot-3`, [result.md](result.md) "Kierros 3") settled
   renewal in Settings; the card links and account-menu dot are implemented.
3. Migrate in the order of design.md section 4; steps 2 and 3 can start
   beside the prototype once IPRally has landed. Airtable's read level is
   step 8. What was decided by judgement is in [result.md](result.md).

## Decisions

### 2026-12-01T18:50:12Z · @jari

(via conductor) Jari 1.12.2026: design decisions 1-5 and 7-9 accepted as recommended; prototype round 1 questions accepted as recommended (direction Otsikossa with Tiivis' attention-first group; one Integraatiot section; expiring shown also as a dot in the account menu, 14 days ahead; request-only pill; no repeated agent warning on access change; Kokeellinen mark in the list). Decision 6 amended: one personal-data skill, but its SKILL.md is a short index (one line per connected account: what, whose, how to reach, state) and each connection's full section lives in its own reference file the agent reads only when it uses that service, so the skill does not grow with every connection.

### 2026-12-02T05:56:45Z · @jari

(via conductor) Jari 2.12.2026 on round 2 (phone comparison): card actions on the phone open as Valikko (a menu). Questions 2-4 (account-menu dot shapes, line in the conversation after renewed sign-in, level on its own row on the phone) not yet answered.

### 2026-12-22T12:33:05Z · @conductor

Jari 22.12.2026 on round 3: direction 1 Asetuksissa. The agent's reply links to the connection's card in Settings, renewal happens there and nothing returns to the conversation; the account menu shows one filled dot for both expired and expiring. Paluulinkki rejected because keeping the return link working would be hard to maintain; Keskustelussa not chosen. Next action: implement whatever of direction 1 production still lacks (agent guide/link to the card, account-menu dot).

## Comments

### 2026-12-02T04:27:48Z · @jari

(via conductor) Jari 2.12.2026 on round 2: he could not see any difference between the picker directions (Valikko / Alalaatikko / Alarivi). The differences exist only on the phone width, so the default desktop view shows identical pages. Fix the round so the difference is visible on the default view, then he answers the four questions.

### 2026-12-22T12:46:57Z · @worker

Kierroksen 3 Asetuksissa-suunta on toteutettu: päättyneen kirjautumisen ohje linkittää juuri kyseisen yhteyden korttiin. Uusiminen tehdään asetuksissa eikä keskustelu jatku itsestään. Tilivalikossa on sama täytetty piste vanhentuneesta ja enintään 14 päivän sisällä vanhenevasta yhteydestä; itsestään uusiutuva Pi-tunniste ei yksin sytytä pistettä. Vaiheen 2 katalogityö ja muut vaiheet eivät kuulu tähän muutokseen.

### 2026-12-24T03:20:31Z · @audit

241c66d39 registers remote MCP providers as data; 47a386bc4 routes expired sign-ins to Settings. Neither replaces all provider-specific cards and contracts. Finish common agent references, connection identity and sign-in facts, card and dialog migration, local-only status reads, explicit checks and provider-specific revocation. Keep renewal in Settings.

### 2027-01-01T06:22:58Z · @conductor

1.1.2027: the maintainer moves his agents' own mail, calendar and Zoom tools to Habitat's connections so that gaps show in his own use first. Filed from it: @zoom-integration, @microsoft-ask-admin-approval, @microsoft-app-unverified. Still to be compared with real accounts before anything is filed: reply drafts with the quoted history, drafts not doubled on a retry, the From header, editing a draft in place, moving by ID, attachments, all inboxes in one call and recurring events; and using connections from scheduled runs, workers and the person's other machines.
