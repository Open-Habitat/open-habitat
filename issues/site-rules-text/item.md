---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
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

- [ ] Prototype round with 2–3 directions and a recommendation.
- [ ] Direction chosen.
- [ ] ADR 0050 amended and implementation issue(s) scoped.
