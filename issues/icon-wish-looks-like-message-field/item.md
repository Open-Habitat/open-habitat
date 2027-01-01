---
created: 2026-12-25
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
source_ref: taskfleet:01map06f5tevdn4sgvagw7z477/icon-wish-looks-like-message-field
originating_run: 01map06f5tevdn4sgvagw7z477
originating_run_kind: spinoff
related: ['@first-conversation-hard-to-find']
lane: unlaned
preparation: ready
---

# The workspace page's first text field asks for an icon but looks like the message field

## Description

On the page of a workspace whose icon has not been chosen, the first and only text field is the icon wish: a large box with *Liitä*, *Sanele* and the round send arrow, drawn like the field where one writes to the agent. A new person who has just opened their workspace and wants to start working can write their first request there and get icon suggestions instead of a conversation.

Seen in the synthetic lab with one workspace and no conversations, at 1280 × 800 and 390 × 844. On the phone the icon card fills most of the first screen.

Expected: the first field on the page starts a conversation, or nothing there looks like a message field.
