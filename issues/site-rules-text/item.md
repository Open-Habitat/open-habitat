---
created: 2026-12-17
updated: 2026-12-20
type: feature
reporter: jari
status: testing
priority: normal
preparation: ready
lane: site-rules-text
---

# Site text for people and agents: one administrator-written rule text on every agent's instructions

_Source: chat_

## Description

An administrator writes one short text that applies to every person on the server and every agent, whatever workspace they work in (for example: "material of kind X must not be brought to this server"). Today such rules live in one repository's AGENTS.md, which an agent in another workspace never reads. ADR 0050's site rules are switches, not text.

Direction (maintainer 17.12.2026, prototype first):
- The text is edited on the Säännöt page and stored in the same broker record as the other site rules; a person or agent cannot change it. Possibly also declarable in site.json, as ADR 0050 allows for switches.
- It is placed in every agent's instructions before the project's own, like Habitat's environment guide today. Work out how it also reaches Taskfleet workers and `pi` in the terminal.
- A person sees and acknowledges the text at first sign-in and whenever it changes; the acknowledgement is recorded in the audit record.
- Honest limit, in the UI and the docs: the text guides people and agents; it does not detect or block material.

Next action: a prototype round (administrator's editor on Säännöt, the person's acknowledgement at sign-in and on change, and how the text is seen later). Implementation waits for the chosen direction; then amend ADR 0050.

## Acceptance Criteria

- [x] Prototype round with 2–3 directions and a recommendation.
- [x] Direction chosen.
- [x] ADR 0050 amended and implementation issue(s) scoped.

## Comments

### 2026-12-17T14:26:32Z · @agent

Prototype round 1: design-system/prototypes/rounds/2026-12-17-sivuston-teksti-ds41mz (built page dist/2026-12-17-sivuston-teksti-ds41mz/offline.html; check-round passes, 176 captures). Directions: Ilmoitus (card on Säännöt; dialog over Habitat; account menu reopens it), Portti (versioned document with change note and a typo-fix option that skips re-acknowledgement; a step before Habitat, first in onboarding; own settings section), Ohjeissa (one layer in the agent's instruction order; non-blocking notice above the composer; shown above the person's own instructions in Tili). Recommendation in NOTES.md: Portti, with Ohjeissa's 'how the agent gets it' preview in the editor. Open for Jari: may acknowledgement block the person; allow a typo fix without re-acknowledgement; is site.json declaration needed now. The reach to Taskfleet workers and terminal pi is still an assumption. Screenshots outside git: /var/tmp/agent-keep/sivuston-teksti-ds41mz.

### 2026-12-17T15:06:56Z · @agent

Prototype round 2: design-system/prototypes/rounds/2026-12-17-sivuston-teksti-2-k7vq3m (built page dist/2026-12-17-sivuston-teksti-2-k7vq3m/offline.html; check-round passes, 208 captures plus contrast spot checks). The text is its own block in the production onboarding (Settings › Onboarding route list, the person's Kartta route). Axis: where the block sits in the route and what brings it back when the text changes. Directions: Alussa (numbered step 2 right after sign-in; a change brings the onboarding back as a one-block route before Habitat; the account menu reopens it read-only), Lopussa (step just before Agent instructions, with the agent's instruction order in the panel; a change is a non-blocking notice above the composer; later in Account › Agent instructions), Kaikille (a card above the route, 'for everyone, also people who already joined', with acknowledgement counts; the person meets it before the numbered route; a change opens the same block over Habitat; later in Account). Recommendation in NOTES.md: Kaikille with Lopussa's agent-instruction order. Reasons: the production Onboarding page promises that changes reach only new people, and this block is the one exception; the rules must be read before Repot fetches material. Open for Jari: is an over-Habitat dialog enough for a change; how to tell this text apart from the existing site instruction in the Agent instructions step (which only reaches the note conversation); site.json lock. Host assumption: the text and acknowledgements live in the ADR 0050 broker record and their own audit record, not in OnboardingDocument or onboardingReceipt. Screenshots outside git: /var/tmp/agent-keep/sivuston-teksti-2-k7vq3m.

### 2026-12-20T12:12:16Z · @conductor

Live trial on 59b116dfd: blocked, not exercised. The installed pilot test server uses Entra and has no site rules snapshot or disposable local sign-in. The separate ARM64 lab could not select the same build because the bundled Taskfleet probe was refused during host upgrade (upgrade-taskfleet-inactive-policy-probe). Publishing, onboarding acknowledgement, the returning Account view, and managed Pi prompt order remain unverified live; no site text was published.

### 2026-12-20T13:01:32Z · @conductor

ARM64 Habitat lab (not the test server), 6aa1a3ebd: passed. An administrator published synthetic text; a fresh person saw it immediately before the note and acknowledged it once (one audit receipt matching browser identity and time). After editing, the returning Account view showed the new text with the original acknowledgement. Two fresh browser-managed Pi conversations in separate workspaces sent the respective text after the Habitat guide and before project AGENTS.md to a synthetic provider. Cleared the site text and verified it was absent in Account.

## Decisions

### 2026-12-20T10:09:41Z · @conductor

Maintainer 20.12.2026 chose round 2 direction **Lopussa**: the block is the onboarding step just before Agent instructions, with the agent's instruction order (Habitat → site text → own instructions → AGENTS.md) in the administrator's panel; later visible in Account › Agent instructions above the person's own note. Re-acknowledgement when the text changes is left out for now and added later only if needed, so no versioned publish or per-version acknowledgement in this slice. Conductor defaults: the existing 'Site instruction for the agent' (note conversation only) is renamed so the two texts cannot be confused; no site.json declaration yet. Next action: amend ADR 0050 and implement the thin slice behind an experimental switch.
