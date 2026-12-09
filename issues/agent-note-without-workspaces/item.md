---
created: 2026-12-05
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Maintainer manual acceptance test
source_ref: maintainer:local-sign-in/agent-note-no-workspace
preparation: ready
closed: 2026-12-09
---

# Agent preferences conversation does not start on an empty workspace list

## Description

On a fresh local sign-in site with no GitHub connection or workspaces, choosing to discuss agent preferences does not open a conversation. App.tsx queues the note request but waits for noteWorkspace indefinitely until expiration if no workspace exists. Proposed: only when needed, create or reuse one ordinary personal local workspace with no remote, without a separate setup step. Reuse an eligible workspace when one exists. Start the intended conversation, or show an actionable error instead of silently doing nothing. Verify a fresh account with no code-host connection, retries without duplicate workspaces or conversations, and the existing-workspace path.

## Comments

### 2026-12-06T16:51:16Z · @conductor

Manual acceptance is still pending. Prepare a separate disposable local-sign-in installation containing fix `2e280c7d2` or later; keep existing test instances intact. Repeat the first-run onboarding path from `/` with a fresh passkey account, no code-host connection, and no existing workspaces. At the final step, choose Start conversation directly (without visiting Settings first); verify one conversation opens in the local workspace. Record the observed build and result here. No new implementation is indicated by the current evidence.
