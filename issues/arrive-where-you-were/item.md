---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@server-browser-hard-to-find', '@first-conversation-hard-to-find']
preparation: ready
lane: new-shell
lane_seq: 40
blocked_by: ['@workspaces-page', '@new-conversation-plus']
---

# Habitat opens where the person was, without a front page

There is no front page any more: Habitat opens where the person was (*Siihen, missä olit*, maintainer, 26.12.2026, @first-conversation-hard-to-find). The specification is `design-system/prototypes/rounds/2026-12-26-ilman-etusivua-1`, version 3, with its `NOTES.md`, which also lists where everything the front page does today goes.

## Next action

Implement on top of @workspaces-page and @new-conversation-plus, behind the same switch:

- `/` opens the conversation that was open last in this browser, otherwise an empty new conversation; `/workspaces` is the page of workspaces. Arriving makes no conversation and starts no agent.
- After archiving, the next conversation that waits, otherwise an empty field.
- On a phone a row says how many wait and opens their list; the maintainer liked this especially.
- A conversation that opened by itself is not marked read by that alone.
- The first message without any workspace creates `muistiinpanot`; if that fails the message stays in the field.
- The front page's notices about the whole server move to the bell, a guest with only shared conversations comes straight to them, and texts that speak of a front page are changed.

## Acceptance Criteria

- [ ] Every row of the notes' table of what the front page does today has its new place.
- [ ] A new tab, another computer, a link, sign-in and sign-out arrive as the notes say.
- [ ] No visit leaves an empty conversation behind.
