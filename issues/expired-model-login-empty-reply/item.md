---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:expired-model-login-empty-reply
lane: provider-recovery
preparation: ready
closed: 2026-12-14
commits:
- hash: 5e1640bcd
  summary: recognize status-free model token expiry
---

# Expired model sign-in leaves an empty failed reply without recovery guidance

## Description

A provider login expiry left repeated empty Failed cards for both user messages and scheduled wakes. Signing in again restored responses. Verified four assistant errors with stopReason error, empty content and provider message “Your authentication token has expired. Please try refreshing it.” No credentials or raw provider output should be rendered. The shared modelAuthFailure in internal/daemon/conversation_linux.go does not match that status-free wording. Both pi_events_linux.go and history_blocks_linux.go use it. Recommended: recognize this expiry, show localized sign-in recovery on the affected reply even after reload, and test live and replay with empty content, avoiding false positives on unrelated expirations. Browser reproduction with synthetic input still pending.
