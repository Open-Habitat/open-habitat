---
created: 2026-12-20
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01maa23tqyfr31rrj8d94gpq6g/observed:short-conversation-send-scroll-hold
originating_run: 01maa23tqyfr31rrj8d94gpq6g
originating_run_kind: spinoff
closed: 2026-12-21
---

# A short conversation jumps when the optimistic send settles

## Description

In a reopened short conversation, a new message can jump up, down, up and back while the optimistic row and native history settle. The release gate and three focused Chromium reruns saw positions 590.8, 636.8, 627.6, 636.8 px. A frame-by-frame probe showed scrollHeight equals clientHeight, with scrollTop at zero, while a scroll-tail hold of 46 px and then 9.2 px lifted the entire bottom-aligned feed. Do not retain disappearing tail height for an unscrollable viewport; keep the existing protection for a following reader in a tall thread.
