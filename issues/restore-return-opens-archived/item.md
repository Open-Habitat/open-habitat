---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
source_ref: taskfleet:01mamrqj9wq2rf3an0zkz5xzvz/restore-return-opens-archived
originating_run: 01mamrqj9wq2rf3an0zkz5xzvz
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-24
commits:
- hash: "598745961"
  summary: 'fix(web): last archive press wins and cancels the restore return'
---

# Returning after a restore can open a conversation that was just archived again

## Description

When a conversation is restored from the archive notice and archived again from the list at once, a slow browser can open the conversation that was just archived. The archive notice with its Restore button disappears within a second or so, although it should stay for eight.

**Reproduce.** Slow the browser's CPU four times. Archive the open conversation, press Restore in the notice, and archive it again from the list as soon as the restore has been sent. In about a third of the runs of a browser test that does this, the page ends up in the archived conversation. That page has its own Restore button, so the archive can still be undone.

**Probable cause.** After a confirmed restore, `web/src/app/App.tsx` returns to the conversation with `navigate(route)`. It checks that no newer archive has been made, but only when the navigation starts. An archive made while the page is still changing does not stop it. This was read from a recorded trace and the code, not proved separately.

**Expected.** A newer archive cancels the return, and the notice stays.

## Resolution

### 2026-12-24T21:01:47Z · @issuectl

Fixed in 598745961; deterministic restore-return browser regression and focused checks pass.
