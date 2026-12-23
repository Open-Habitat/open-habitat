---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: trial of the installed product on a disposable server
source_ref: taskfleet:01majcaxkyjkzk2q428p86re8r/finding:multiplayer-invite-before-first-message
originating_run: 01majcaxkyjkzk2q428p86re8r
originating_run_kind: spinoff
---

# An invitation cannot be opened before the owner's first message

## Description

**Steps.** Alice starts a multiplayer conversation and invites Bob, but writes nothing. Bob opens the invitation.

**Expected.** The invitation with *Join*. Bob can join, reload, and write first; Alice's first message arrives in his open page.

**Observed.** Bob is told that the conversation is not available and that the owner may have removed him. His page does not recover when Alice writes. Meanwhile Alice's own page gets HTTP 503 `native_source_unavailable` from the conversation's `shared` read every few seconds.

**Cause.** Pi writes a conversation's history file with its first message. The invitation is allowed before that, on the proof of the conversation's origin, but the reads that follow it require the file.
