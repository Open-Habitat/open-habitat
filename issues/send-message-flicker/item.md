---
created: 2026-12-08
updated: 2026-12-08
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:conductor-0812/send-message-flicker
lane: unlaned
preparation: ready
closed: 2026-12-08
---

# Conversation view flickers briefly after sending a message

## Description

Maintainer report 8.12.: sometimes after sending a message the conversation view flickers for a moment, as if some control (for example a next/follow-up button or similar) appeared and disappeared quickly several times in a fast rhythm. Intermittent. Investigate which elements mount/unmount or toggle visibility in the first seconds after send (composer controls, queued-message row, live status, scroll-to-bottom, suggestion or 'next' buttons), on desktop and phone.

## Resolution

### 2026-12-08T06:45:57Z · @issuectl

Reproduced status-recheck flicker at desktop and phone widths; the Stop and Rename controls now stay in place without enabling writes on stale status. See result.md for the synthetic lab evidence.
