---
created: 2026-12-05
updated: 2026-12-05
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Maintainer manual acceptance test
source_ref: maintainer:local-sign-in/agent-note-no-workspace
preparation: ready
---

# Agent preferences conversation does not start on an empty workspace list

## Description

On a fresh local sign-in site with no GitHub connection or workspaces, choosing to discuss agent preferences does not open a conversation. App.tsx queues the note request but waits for noteWorkspace indefinitely until expiration if no workspace exists. Proposed: only when needed, create or reuse one ordinary personal local workspace with no remote, without a separate setup step. Reuse an eligible workspace when one exists. Start the intended conversation, or show an actionable error instead of silently doing nothing. Verify a fresh account with no code-host connection, retries without duplicate workspaces or conversations, and the existing-workspace path.
