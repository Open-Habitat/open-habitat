---
created: 2026-12-12
updated: 2026-12-12
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-12/bb-quota-in-thinking
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# A Claude usage-limit notice shows only inside the collapsed thinking section

## Description

Reported by the maintainer on a pilot installation (v0.1.15) on 12.12.2026 in the evening, with a screen recording that has not been analysed yet.

During a conversation on a Claude subscription route, a Claude usage-limit (quota) notice was shown only inside the reply's collapsed thinking section. Nothing outside the thinking section said that the turn had hit the quota; the maintainer saw the notice only because they happened to open the thinking section by accident. A person who never opens thinking would not learn why the agent stopped or what to do next.

Expected: a provider quota or usage-limit notice is never hidden in thinking. It reaches the conversation where the person reads, as a visible notice or error on the turn, naming the route and, when the provider gives it, when the limit resets. Find how the notice reaches the client (Claude bridge or Pi, an error event, assistant text, or thinking content) and why it renders as thinking.

## Acceptance Criteria

- [x] A provider-limit notice is visible on the turn without opening thinking, both from the live journal and after reload.
- [x] The notice identifies the provider route and shows the reset time when Pi retains it.

## Resolution

### 2026-12-12T21:35:39Z · @issuectl

Provider-limit notices appear on the turn outside collapsed thinking, from the live journal and after reload. Integration verification and the accepted baseline exception are recorded in result.md.
