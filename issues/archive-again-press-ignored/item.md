---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
source_ref: taskfleet:01mamrqj9wq2rf3an0zkz5xzvz/archive-again-press-ignored
originating_run: 01mamrqj9wq2rf3an0zkz5xzvz
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
commits:
- hash: "598745961"
  summary: 'fix(web): last archive press wins and cancels the restore return'
---

# Archiving again right after a restore is ignored while the first archive is unanswered

## Description

When a conversation is archived, restored and archived again before the host has answered the first archive, the last press does nothing. The conversation stays in the list, without a message.

**Reproduce.**

1. Hold the host's reply to the first archive request.
2. Archive a conversation from the list, and press Restore in the notice. The conversation is back in the list.
3. Press Archive on it again while the first reply is still held.
4. Release the reply.

Only the first archive and the restore are sent, and the conversation stays in the list. Seen in 4 of 4 completed runs with synthetic data. Nothing is lost, and archiving works again once the replies have arrived.

**Cause.** `changeArchive` in `web/src/app/App.tsx` ignores a press while an earlier write in the same direction is unanswered (`archiveInFlight`). That is meant for repeated presses, but it also catches an archive that follows a restore.

**Expected.** The last press decides: the conversation leaves the list and ends up archived.

## Resolution

### 2026-12-24T21:01:47Z · @issuectl

Fixed in 598745961; browser regression and focused web/browser checks pass.
