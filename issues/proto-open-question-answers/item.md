---
created: 2026-12-23
updated: 2026-12-23
type: improvement
reporter: jari
status: open
priority: normal
related: ['@rail-open-questions-yours']
lane: proto-open-question-answers
preparation: pending
---

# Prototype: answer open questions with buttons, a free answer and more information

_Source: chat_

## Description

Maintainer 23.12.2026: the open questions an agent leaves above the composer (`open_questions` tool, `web/src/components/OpenQuestions.tsx`) are hard to understand and hard to answer. Today a question is one short line; its options are shown as a plain list, and answering means pressing Vastaa and typing. The maintainer wants:

- **Quick answers as buttons**: each option the agent offers is a button that answers the question in one press.
- **A separate free answer**: a way to write your own answer beside the buttons.
- **Lisätietoa** (more information): behind a control, a longer explanation of what the question is about and what each answer changes, written by the agent when it asks.

## Plan

Prototype first (one round, directions and a recommendation), then implementation from the chosen direction. The agent side needs a field for the longer explanation in the `open_questions` tool and guide; the prototype shows what the agent would write there.

## Acceptance Criteria

- [x] Prototype round with directions, a recommendation and questions for the maintainer.
- [ ] Direction chosen.
- [ ] Implementation issue scoped.

## Comments

### 2026-12-23T17:53:34Z · @agent

Prototype round 1 is ready for Jari's choice: `design-system/prototypes/rounds/2026-12-23-kysymyksiin-vastaaminen-1/` (NOTES.md), built page `design-system/prototypes/dist/2026-12-23-kysymyksiin-vastaaminen-1/offline.html`.

Axis: where the answering happens, and how much of the explanation shows before the person presses Lisätietoa.

1. Paneeli: all questions in the side panel, the question alone.
2. Kentän yllä: the count line unfolds one question above the field with the first paragraph of the explanation; the free answer uses the ordinary message field.
3. Arkki: one question at a time on a sheet, with what each answer changes.

Recommendation: 2. It says what the matter is without a press, needs no second text field and keeps the conversation visible on a phone. It would replace the panel list chosen on 17.12.2026.

Questions for Jari:

1. Which direction?
2. May the line open the question above the field instead of the panel, so that there is no list? (Recommended: yes, 1 / 5 stepping is enough.)
3. Does a button answer leave at once also when it cannot be undone? (Recommended: yes; an irreversible action can still raise its own permission question.)
4. Does each answer leave as its own message? (Recommended: yes.)

Agent side, sketched in NOTES.md: `details` (Markdown), `effect` per option, `recommended`, and guide text. The implementation has to bound or lazily load `details`, because twelve long ones would travel in every snapshot.

`check-round.mjs` passed (164 captures, light/dark, 1440/390). Typed free answers, Escape and double-click were checked separately in all three directions as they apply.

## Decisions

### 2026-12-23T19:18:37Z · @conductor

Jari 23.12.2026 on round 1: direction 1 Paneeli (all questions in the side panel, buttons and own answer). Looks good, but the Lisätietoa part needs riffing before implementation.

### 2026-12-23T19:21:08Z · @conductor

Jari 23.12.2026 (riff on Lisätietoa): the agent has a free hand to write the explanation in a way the person understands (no fixed structure); a short effect line under each answer button is good; add a 'Kysy selvennystä' button. Where the explanation opens is still open: round 2 draws the alternatives.
