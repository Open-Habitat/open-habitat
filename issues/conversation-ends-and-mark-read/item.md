---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: high
related: ['@read-position-across-devices']
provenance: user
source_ref: chat-20270101-conversation-ends
lane: unlaned
preparation: ready
---

# To the beginning, to the end, and everything read

## Description

Two gaps in moving through a long conversation, from the maintainer on a Mac (1.1.2027):

- **⌘↑ and ⌘↓ do not go to the beginning and end of the conversation**, as they do elsewhere on a Mac. Most of the time the focus is in the message field, where they move the caret, or on the page, which itself does not scroll.
- **With unread messages there is no way straight to the end.** The button says *Next unread · 47* and goes one step at a time. Somebody who does not want to read them all has no act for "take me to the end and mark everything read".

## Decision

Conductor, 1.1.2027, from the maintainer's words: one act, *to the end*, does both. It stands beside *Next unread* as the other half of the same button, and ⌘↓ is its shortcut. With nothing unread it only goes to the end. Marking is undone from the same place for a moment, because the unread marks are otherwise lost by one press.

## Acceptance Criteria

- [ ] On a Mac ⌘↑ goes to the beginning of the conversation and ⌘↓ to its end, from the page and from an empty message field. In a field with text they first do what the system does, and at the text's own beginning or end they move the conversation. Ctrl+Home and Ctrl+End do the same elsewhere.
- [ ] The beginning means the first message, also when older ones are still to be read from the server; the person sees that it is being fetched and can stop it.
- [ ] *To the end* marks every message read, on the person's other devices too, and can be undone.
- [ ] The shortcuts are found where the others are, and do not act in the terminal, the editor, a menu, a dialog or another text field.
