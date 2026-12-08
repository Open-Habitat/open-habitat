---
created: 2026-12-08
updated: 2026-12-08
type: bug
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/send-message-flicker
lane: unlaned
preparation: ready
---

# Conversation view flickers briefly after sending a message

## Description

Maintainer report 8.12.: sometimes after sending a message the conversation view flickers for a moment, as if some control (for example a next/follow-up button or similar) appeared and disappeared quickly several times in a fast rhythm. Intermittent. Investigate which elements mount/unmount or toggle visibility in the first seconds after send (composer controls, queued-message row, live status, scroll-to-bottom, suggestion or 'next' buttons), on desktop and phone.
