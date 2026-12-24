---
created: 2026-12-24
updated: 2026-12-24
type: feature
reporter: jari
status: done
priority: high
related: ['@proto-open-question-answers']
preparation: ready
provenance: maintainer
lane: open-questions
closed: 2026-12-24
---

# Open questions get their own page, answer buttons and a thread for asking more

## Description

An agent's open question above the message field is one short line with a plain list of options. The person cannot see what an answer leads to, cannot answer with a press and cannot ask what the question means without the text being taken for an answer.

Build the design chosen in `proto-open-question-answers`: round 1 the panel with answer buttons and an effect line under each, round 2 direction *Sivu* (the panel turns into the question's own page with a free-form explanation), round 3 direction *Ketju* (asking has its own button and field, and exchanges collect under the explanation). The rounds in `design-system/prototypes/rounds/2026-12-23-kysymyksiin-vastaaminen-1`, `-2` and `2026-12-24-kysymyksiin-vastaaminen-3` are the specification.

Situation: the agent asks whether old backups may be deleted. The person opens the page, asks what is in them, reads the reply there and in the conversation, sees that the recommendation changed, and answers with a button.

## Acceptance Criteria

- [x] The agent can give a question an explanation, an effect per option, a recommended option and at most three answers written in advance. Existing questions without them look and work as before.
- [x] The person can answer with a button or in their own words, and ask for clarification any number of times while the question stays open. Asking and answering have separate fields and buttons; Enter never sends an answer.
- [x] Every clarification and its reply is an ordinary part of the conversation and also shows on the question's page. Each has its own id, so that a reply reaches the right question.
- [x] After a clarification the agent may move the recommendation or withdraw the question with a reason, and the page always says so. The buttons keep their order and place.
- [x] Waiting while the agent is busy, a reply arriving while the person is elsewhere, a turn that ends without a reply, offline, reload, a second window and a phone behave as the round shows. No waiting time is estimated.
- [x] The agent can link up to three of this conversation’s offered views or files by ID. The card and page open them like their conversation offers, or say the offer is missing or withdrawn. The short question text makes web addresses pressable; the explanation uses Markdown links.
- [x] Off by default behind its own experiment.
