---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: untriaged
priority: normal
provenance: agent
source_ref: taskfleet:01mbarpgp9s3k4e3dvcnjkq8r6/link-button-label
originating_run: 01mbarpgp9s3k4e3dvcnjkq8r6
originating_run_kind: spinoff
---

# A link styled as a button has its label at the top edge

## Description

A link that wears the button style has its label at the top edge of the button instead of in the middle, and underlined. `controlClassName` is made for native buttons, whose label the browser centres by itself; a link with the same classes is `display: block` with a fixed height and no vertical padding.

Seen in the archived conversation's foot, on the link to the conversation that continued it (`archived-foot-successor` in `web/src/components/ConversationArchive.tsx`): 40 px high at phone width and 32 px on a desktop, with a line height of 17 and 16 px.

To see it: continue a conversation in a new one from its offer, then open the previous, archived conversation. "Avaa jatkokeskustelu" stands at the top edge of its green button.

Other links that use `controlClassName` (offer cards, integrations, schedule notes) may have the same look where nothing else lays them out; check them together.
