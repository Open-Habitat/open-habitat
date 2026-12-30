---
created: 2026-12-29
updated: 2026-12-30
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: Reproduced on the unchanged main branch in the synthetic browser host
source_ref: taskfleet:01mb0wth0smt6xgbqz6npfbm50/observed:desktop-start-page-guide-not-restored
originating_run: 01mb0wth0smt6xgbqz6npfbm50
originating_run_kind: spinoff
---

# An open start-page guide can close when a desktop conversation reloads

## Description

At desktop width, choose an authored goal in an empty conversation. Its guide opens beside the field. Send the goal's skill invocation and let native history show it. Reload without closing the guide. The same conversation and its goal are still visible, and the header offers **Show guide**, but the previously open guide is closed. Returning an open guide is part of `panel-state-per-conversation`; the phone case, where the panel was explicitly closed, should still stay closed.

The existing Chromium lab test `lab-start-page-goal.spec.ts`, “goal chip and guide panel 1440 light”, reproduced this on both the first-send recovery branch and unchanged main `a21da9923`, with `OH_REPLY_DELAY_MS=60` and `OH_REPLY_SEED=ae604fe3331c2f67`. It reaches the native skill entry and a visible guide toggle, then fails waiting for the guide after reload. The same suite's new first-send goal recovery case and the phone guide case pass. This is separate from failed first sends.
