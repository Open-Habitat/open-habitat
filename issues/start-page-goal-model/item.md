---
created: 2026-12-10
updated: 2026-12-10
type: feature
reporter: jari
status: done
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/start-page-model
lane: unlaned
closed: 2026-12-10
---

# Start page goals can name their own default model

## Description

Maintainer request (10.12.2026): a goal in .agents/start-page.md can say which model, and optionally which thinking level, the conversation it starts uses, e.g. a cheap fast model for 'Sihteerin katsaus' and a strong one for a coding goal. Today the conversation takes the workspace default or the person's default. Proposed fields: 'model' (provider/model id as Pi names it) and 'thinking' (one of the levels Pi accepts), both optional. Precedence for a conversation started from the goal: goal > workspace default > personal default. If the named model is unavailable to this person (no credential or provider), start with the next default and say so once in the conversation; don't refuse the page. Strict validation as for other fields (format only, not availability). The model picker shows the source as the start page goal. Update the shipped start-page skill (internal/daemon/start-page-skill/SKILL.md) table and example.
