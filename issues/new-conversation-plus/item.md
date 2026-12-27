---
created: 2026-12-26
updated: 2026-12-27
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@first-conversation-hard-to-find', '@server-browser-hard-to-find']
preparation: ready
lane: new-shell
lane_seq: 20
blocked_by: ['@workspace-quick-choices']
---

# A plus starts a conversation in the right workspace

A person finds how to start a conversation, and it goes to the right workspace. The maintainer has chosen all the parts (@first-conversation-hard-to-find): the plus that goes straight to writing (round 3), the usual workspaces in fixed places and `#` at the start of a message (round 4), and the person's own list (round 5, *Omassa listassa*, 26.12.2026: "this is enough, it can go to implementation").

The chosen prototype is the specification: `design-system/prototypes/rounds/2026-12-26-ensisilmays-5-pikavalinnat`, direction 2, with what the implementation needs from rounds 3 to 5 as one list in its `NOTES.md` (the parts for direction 1 do not apply).

## Next action

Implement in the browser, on top of @workspace-quick-choices:

- The plus in the sidebar and in the phone's upper corner, and Alt+N. It opens an empty message field; no conversation is made and no agent started before the person writes.
- The place beside the field: the name, why it is suggested, up to five buttons and *Muut*. Changing it carries the text and the attachments along.
- *Muokkaa* opens the list: order by dragging or with arrows, add, remove, *Palauta käytetyimmät*, undo. The first is the default, with the words that it holds when no workspace is open; in a workspace, that workspace wins.
- The offer of a workspace that has become common (*Lisää* / *Ei*).
- `#` at the start of the first message completes a workspace's name; elsewhere it is text.
- An unfinished text is kept as a draft that the plus finds.
- The same list first in the schedule's workspace choice. The front page's field of the prototype is not made, because the front page goes away.
- The texts of the explain mode, in every language.

The strip of places, the page of workspaces and the arrival without a front page change the same shell. Until they are all in, they share one switch in experimental features, so that nobody gets half of the change.

## Acceptance Criteria

- [ ] The chosen prototype's moments work in the product at 1440 and 390 px, light and dark, by mouse and by keys.
- [ ] A person who has never seen the product can start a conversation without being told where, and does not take a new workspace for it.
- [ ] Changing the place or leaving the page loses no text and leaves no empty conversation.
- [ ] With the switch off nothing changes.
