---
created: 2026-12-23
updated: 2026-12-24
type: improvement
reporter: jari
status: done
priority: normal
related: ['@rail-open-questions-yours']
lane: proto-open-question-answers
preparation: pending
closed: 2026-12-24
closed_by: conductor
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

### 2026-12-23T19:53:45Z · @agent

Prototype round 2 is ready for Jari's choice: `design-system/prototypes/rounds/2026-12-23-kysymyksiin-vastaaminen-2/` (NOTES.md), built page `design-system/prototypes/dist/2026-12-23-kysymyksiin-vastaaminen-2/offline.html`.

Axis: where the explanation of a question opens from the panel's card.

1. Kortti: inside the card, in place.
2. Sivu: the panel turns to the question's own page with a way back; the buttons end the explanation.
3. Vieressä: a wide reading pane over the conversation; the list and the buttons stay beside it. On a phone it is the same as 2.
4. Keskustelu: at the end of the conversation; the clarification is written in the ordinary message field.

Recommendation: 2. It works the same for two lines and two screens, on desktop and phone, and wide tables can use the panel's existing expand button. Easy questions are still answered straight from the list.

Kysy selvennystä in every direction: the question goes to the agent as an ordinary message quoting the open question, the reply appears under the explanation, and the question stays open with its buttons usable. If the person has moved on, the card says that the agent replied.

Questions for Jari:

1. Which direction?
2. Do the clarification and its reply also show in the conversation? (Recommended: yes, they are the agent's own history.)
3. After answering on the page, back to the list or on to the next question? (Recommended: the list.)

Agent side: today a message quoting an open question closes it, so a clarification has to be told apart from an answer, and the reply needs a link to its question. NOTES.md proposes a new `open_questions` action. The state where the agent replies only in the conversation is not drawn.

`check-round.mjs` passed (208 captures, light/dark, 1440/390). Escape and focus return, double-click, typed clarification, a reply arriving with the panel closed, and the phone frames inside a sandboxed frame were checked separately.

### 2026-12-24T03:42:09Z · @agent

Prototype round 3 is ready for Jari's choice; `result.md` has the directions, the recommendation (1 Ketju) and three questions.

## Decisions

### 2026-12-23T19:18:37Z · @conductor

Jari 23.12.2026 on round 1: direction 1 Paneeli (all questions in the side panel, buttons and own answer). Looks good, but the Lisätietoa part needs riffing before implementation.

### 2026-12-23T19:21:08Z · @conductor

Jari 23.12.2026 (riff on Lisätietoa): the agent has a free hand to write the explanation in a way the person understands (no fixed structure); a short effect line under each answer button is good; add a 'Kysy selvennystä' button. Where the explanation opens is still open: round 2 draws the alternatives.

### 2026-12-24T02:59:40Z · @jari

(via conductor) Jari 24.12.2026: round 2, direction 2 Sivu. Next: riff how asking the agent for clarification happens on that page.

### 2026-12-24T04:19:04Z · @jari

(via conductor) Jari 24.12.2026 on round 3: also prototype an alternative where asking more happens in the main conversation. Round 4.

### 2026-12-24T04:20:12Z · @jari

(via conductor) Jari 24.12.2026: Ketju. It already is what was asked for round 4, because the questions and answers show on the page and in the main conversation, and having the answer in two places is fine. Round 4 is not needed. Next: implement.

## Resolution

### 2026-12-24T04:20:37Z · @conductor

Rounds 1-3 chosen: Paneeli, Sivu, Ketju. Implementation: open-question-page-and-thread.
