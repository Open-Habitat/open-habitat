---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: high
provenance: other
provenance_detail: trial of the installed product on a disposable server
source_ref: taskfleet:01majcaxkyjkzk2q428p86re8r/finding:shared-conversation-reload-404
originating_run: 01majcaxkyjkzk2q428p86re8r
originating_run_kind: spinoff
---

# Reloading a shared conversation gives a bare 404

## Description

**Steps.** Alice shares a conversation with Bob. Bob opens it from *Shared with you* (`/shared/<share>`) and reloads the page, or opens that address directly. It fails both before and after joining.

**Expected.** The invitation or the conversation, as before the reload. Signed out, the sign-in page, and the shared conversation after signing in.

**Observed.** The gateway's plain `404 page not found`; only going back to the front page leads in again. Starting sign-in from that address is refused as well, because the return address is not accepted.

**Cause.** The gateway keeps its own list of page addresses, and `/shared/` was never added to it. Nothing compares that list with the addresses the browser handles.

**Wanted.** Every address the browser handles survives a reload, and a test keeps the two lists equal. The answer for a shared address must not tell anyone whether the share exists.
