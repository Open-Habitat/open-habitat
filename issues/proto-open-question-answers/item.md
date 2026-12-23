---
created: 2026-12-23
updated: 2026-12-23
type: improvement
reporter: jari
status: open
priority: normal
related: ['@rail-open-questions-yours']
lane: proto-open-question-answers
preparation: ready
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

- [ ] Prototype round with directions, a recommendation and questions for the maintainer.
- [ ] Direction chosen.
- [ ] Implementation issue scoped.
