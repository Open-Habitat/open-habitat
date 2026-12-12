---
created: 2026-12-12
updated: 2026-12-12
type: task
reporter: jari
status: done
priority: normal
preparation: pending
provenance: chat
source_ref: chat:2026-12-12/pi-parity
lane: unlaned
closed: 2026-12-12
closed_by: conductor
---

# Research: which Pi features a Habitat conversation lacks

Maintainer 12.12.2026: "Is there anything else we are missing, or might want to support, from Pi?" Map what Pi 1.10 offers a terminal user (built-in slash commands such as /settings, /model, /thinking, /scoped-models, /login, /logout, /new, /resume, /name, /session, /tree, /fork, /clone, /compact, /import, /copy, /export, /share, /bug, /trust, /mcp, /reload, /hotkeys, /changelog; keyboard actions; RPC commands; extension UI capabilities) against what a Habitat conversation offers today, and recommend which gaps are worth supporting.

Next action: a research report (no product change): for each Pi capability, whether Habitat supports it, has its own equivalent, lacks it, or it does not apply in a browser; who would use each gap and how much it would take; a short ranked recommendation. Each recommendation becomes its own issue only after the maintainer picks.

## Decisions

### 2026-12-12T11:41:51Z · @jari

(via conductor) 12.12.2026: implement the extension editor request (extension-editor-request) and prompt recall (composer-prompt-recall). Branching waits for a real need (prototype ready in proto-conversation-branch). Session-wide usage waits until someone pays with their own keys. The rest (compaction/retry/queue toggles, trust view, MCP management, changelog, export/import): not now.

## Resolution

### 2026-12-12T11:41:51Z · @conductor

Survey done; picks filed.
