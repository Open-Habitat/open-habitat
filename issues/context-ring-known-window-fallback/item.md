---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:context-ring-known-window-fallback
closed: 2026-12-13
---

# Context meter falls back to tokens despite an available model window

## Description

The conversation header switched from a percentage to a token count on 0.1.17. The installed model catalog reports a 272000-token window for openai-codex/gpt-6.3-astra. ContextRing uses the abbreviated count when contextUsage cannot determine the window. Trace selected model, provider matching and catalog availability in the actual browser path; do not assume why it is missing. Restore percentages for known windows, including reload and switching conversations. Keep the token fallback when genuinely unknown and avoid stale percentages from another model. No hard-coded model limits.

## Acceptance Criteria

- [x] Known windows show percentages and unknown windows stay in tokens when switching conversations or reloading.
- [x] New Conversation is enabled and can start with a model chosen from the daemon catalog.

## Resolution

### 2026-12-13T18:57:04Z · @issuectl

Kept scheduling provenance out of the browser catalog. The host-backed regression verifies both the context meter and new-conversation model selection; see result.md.
