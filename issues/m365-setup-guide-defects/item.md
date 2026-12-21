---
created: 2026-12-18
updated: 2026-12-21
type: bug
reporter: conductor
status: testing
preparation: ready
priority: normal
related: ['@m365-setup-guide-field-findings']
lane: m365-tenants
---

# Microsoft setup guide: keep an interrupted walk, complete the Entra tenant step, align names, state consent

## Description

Four defects with one clear expected behaviour each, confirmed in `@m365-setup-guide-field-findings` (`result.md`, "Focused fixes for Sol" items 1, 3, 4 and 5; evidence with file:line there). Item 2 (save summary) and the layout questions go to that issue's prototype round instead.

1. **Resume without changing target.** Closing and reopening the Microsoft levels dialog in the same settings session restores level, kind, choices, position and unsaved fields; reopening no longer silently switches to own-only. Never replay a completed write or auto-retry an uncertain one. No durable browser storage.
2. **Complete both shared Entra steps** (conversion and new registration): the *Allow only certain tenants* / *Manage allowed tenants* choice, required restriction, the optional *Allow all tenants* choice and older Entra without the choice. Correct the too-broad "any organisation can approve" warning and the completion cue. Own-only unchanged.
3. **Align navigation references** with the rendered server-area label in each locale (directions, settings search, Explain); keep old terms searchable.
4. **State the consent requirement** on both shared publisher steps: with an unverified publisher, each other organisation's administrator must approve each app; approval at home does not carry over. Do not promise that verification removes the need (the guided scopes include one that always needs administrator consent).

