---
created: 2026-12-17
updated: 2026-12-24
type: feature
reporter: jari
status: done
priority: normal
preparation: ready
lane: share-within-server
closed: 2026-12-24
closed_by: audit
---

# Share a view or files with named people on the same server

_Source: chat_

## Description

Today a view or a file offer is either visible only to its owner, or public to anyone who has the link. Many teams keep public links switched off on their server, and then there is nothing in between: a person cannot show a view or a set of files to a colleague or a manager on the same server, for example to get it approved.

## Idea

A third sharing level between owner-only and public:

- shared with **named people on the same server**, or with **everyone signed in to the server**;
- **read-only** for the recipients;
- the recipient sees exactly what was shared at that moment, the same frozen copy that publishing promises, and a later change by the owner or their agent needs a new share;
- listed for administrators alongside public links, and allowed or disallowed by a site setting like public links are;
- people are chosen and identified the same way as when inviting participants to a shared conversation, which already settles naming and membership on the server.

Open design questions: where a recipient finds what was shared with them (sidebar, notification, a conversation), whether a recipient can respond (approve, comment) or only view, how the owner sees and withdraws shares, what happens when a recipient is withdrawn or removed, and how this sits next to shared conversations.

## Plan

Design and prototype first; implementation only after a direction is chosen.

## Acceptance Criteria

- [x] Design note and prototype round with directions and a recommendation.
- [x] Direction chosen.
- [x] Implementation issue(s) scoped from the chosen direction.

## Comments

### 2026-12-17T08:00:55Z · @agent

Design and prototype round 1 ready for review: design.md (model and six decisions with recommendations) and result.md. Round design-system/prototypes/rounds/2026-12-17-sisainen-jako-7ma4hd, three directions on one axis (where a share is made and received): 1 Taso (level control on the card, Tuotokset › Jaettu sinulle, approve or request changes on the version), 2 Lähetys (send with cover note and approval request, Saapuneet inbox), 3 Kirjanpito (people-first on the Tuotokset page, view-only). Recommendation: 1 Taso, with the gateway keeping the grant list as an ADR 0032 amendment.

### 2026-12-17T10:00:13Z · @conductor

Round 1: Jari chose direction Taso, but the round must be redone on the real card components; round 2 (17.12.2026).

### 2026-12-17T10:17:37Z · @agent

Round 2 ready: Taso on the production components (shell, rail, OfferCard/OfferActions, ViewSplit/ViewHeader, Tuotokset sh-* markup, Kutsu list), round design-system/prototypes/rounds/2026-12-17-sisainen-jako-2-cdgyfq. Riffs on where the share lives: 1 Valikko (globe's place opens level menu, Kutsu add-one-at-a-time, who-has-it in the menu, recipient answers via Vastaa menu), 2 Rivillä (level as words on the facts line, ticked people, responses as a status line on the card, answer buttons in header), 3 Otsake (card shows level only, share sheet under the panel header, answer bar at panel foot). Recommendation: 1 Valikko with riff 2's visible answer buttons for the recipient. Details in result.md.

### 2026-12-17T10:34:58Z · @conductor

Round 2: Jari chose 1 Valikko; round 3 makes everything else identical to production and riffs the menu for choosing people (17.12.2026).

### 2026-12-17T10:35:25Z · @conductor

Jari (17.12.2026): the card and panel header show a symbol of the current sharing level (Vain sinä / Valitut henkilöt / Kaikki palvelimella / Julkinen linkki) in place of today's lock/globe.

### 2026-12-17T10:57:05Z · @agent

Round 3 (Valikko on the production ViewOfferCard/FileOfferCard/ViewHeader; only the level control and its menu are round-own) in design-system/prototypes/rounds/2026-12-17-sisainen-jako-3-wf9pbk/. Directions for choosing people: 1 Samassa (people section inline under the levels, immediate with Kumoa), 2 Toinen askel (second step with chip field and ticks, applies on Jaa/Tallenna), 3 Haku ensin (name field and frequent collaborators first, levels as Segmented at the foot, immediate). Recommendation: 1 Samassa; direction 2's chip field only if owners share with many at a time. Details and questions in result.md.

### 2026-12-17T11:28:49Z · @conductor

Round 3: Jari chose 2 Toinen askel. Fix the popover jumping between steps and the level icon's alignment in the card's bottom row; round 4 riffs the second step (17.12.2026).

### 2026-12-17T11:48:14Z · @agent

Round 4 ready in design-system/prototypes/rounds/2026-12-17-sisainen-jako-4-q7m2tx/: the popover's side is chosen once and its height reserved for the second step, so neither edge moves between steps (measured at the card's top, middle and bottom, desktop and phone sheet); the level symbol now sits on the facts line exactly like the production lock (round 3 had it 2 px high). Second-step riffs: 1 Sirut (chips in the field over a grouped ticked list), 2 Kaksi osaa (Näkevät tämän with inline Poista over Lisää henkilöitä with inline Lisää), 3 Tiivis (one-line ticks, recent first, Näytä kaikki). Recommendation: 2 Kaksi osaa. Details and questions in result.md.

### 2026-12-17T14:39:33Z · @agent

The live test server was not exercised end to end because no approved synthetic GitHub sign-in pair was available. On a separate local-passkey lab built from the same product commit (`5b10a0d83`), all two-account checks passed with separate Unix users: sender-only opt-in, named sharing on both cards and headers, recipient HTML read and byte-exact download, signed-out denial, withdrawal on the next read, fresh open after regrant, and pause/resume without regrant. Public links were disabled for the lab check; the prior lab configuration was restored. No named-sharing defect was observed.

## Decisions

### 2026-12-17T12:03:06Z · @jari

(via conductor) Round 4: riff 1 Sirut for the second step (chips in the name field over a ticked list). No recent or frequent groupings (Jaat usein, viimeaikaiset) for now: the list is just the people on the server. Next action, implementation of the chosen design, awaits agreement.

### 2026-12-17T12:42:58Z · @jari

(via conductor) Implementation of the chosen design (round 4, Sirut, no recent/frequent groups) approved 17.12.2026, as a default-off experiment.

## Resolution

### 2026-12-24T03:20:30Z · @audit

a465a1507 and d7441ff44 implement and exercise named recipients. 9defea0a0 adds the later approved follow mode.
