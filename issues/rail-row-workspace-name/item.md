---
created: 2027-01-01
updated: 2027-01-01
type: improvement
reporter: jari
status: testing
priority: high
provenance: user
source_ref: chat-20270101-rail-workspace-name
lane: unlaned
preparation: ready
---

# The conversation list repeats the workspace's name on every row

## Description

Each row in the sidebar's conversation list repeats the workspace's name beside the title, although the workspace's icon or emoji already stands at the front of the row. In a narrow sidebar the name takes the room of the title, which is cut to a word or two. The maintainer: needless clutter (1.1.2027).

Take the name off the rows in every section, also where the browser's waiting flag stands. The icon keeps the name for a pointer, a keyboard and a screen reader.

## Acceptance Criteria

- [ ] No row of the conversation list shows the workspace's name as text; the title gets the room.
- [ ] The name is still found from the icon, and is part of the row's accessible name.
- [ ] Two workspaces without an icon of their own can be told apart.
- [ ] Group headings by workspace stay.
