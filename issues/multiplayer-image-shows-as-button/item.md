---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: trial of the installed product on a disposable server
source_ref: taskfleet:01majcaxkyjkzk2q428p86re8r/finding:multiplayer-image-shows-as-button
originating_run: 01majcaxkyjkzk2q428p86re8r
originating_run_kind: spinoff
related: ['@multiplayer-participant-images']
---

# A participant's image shows as a load button instead of a picture

## Description

**Steps.** In a shared conversation Bob attaches a PNG and sends it.

**Expected.** Alice and Bob both see the picture in the conversation at once, as a person sees the pictures they send in an ordinary conversation.

**Observed.** Both see the text *Image · image/png* and a button that loads the block's content. The picture shows only after pressing it, and again after each reload.

**Wanted.** The picture shows without a press. The limits on type and size and the check of who may read it stay as they are.
