---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@server-browser-hard-to-find', '@first-conversation-hard-to-find']
preparation: ready
lane: unlaned
lane_seq: 35
---

# A waiting row can show how the last reply begins

On the page of workspaces a waiting conversation's row says why it waits: its question, the recap's next step, or else the beginning of the last reply (@workspaces-page). The browser has the first two; for the last the host sends only the reply's id and time.

## Next action

Send the first line of the last finished reply with the conversations that wait, as plain text, cut to a small fixed length, without reading a history again for every snapshot. The same access as to the conversation itself: nobody gets it who could not open the conversation.

## Acceptance Criteria

- [ ] A waiting conversation without a question or a recap has the beginning of its reply, in one line without markup.
- [ ] A snapshot with a hundred conversations does not become noticeably slower or larger; the numbers are in `result.md`.
- [ ] An independent review, because this changes a contract.
