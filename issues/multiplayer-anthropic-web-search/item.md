---
created: 2026-12-10
updated: 2026-12-10
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/multiplayer-review
lane: unlaned
preparation: ready
closed: 2026-12-10
---

# Multiplayer server key: Anthropic models, provider web search, histories in resume list

## Description

Maintainer review of the multiplayer server-key implementation (10.12.2026):

1. Provider-hosted web search must work in multiplayer conversations (OpenAI's hosted web search tool, Anthropic's web search server tool). The gateway's allowlist currently refuses provider-hosted tools.
2. Multiplayer histories must not be hidden from Pi's ordinary resume list. The owner continuing a history alone is not other people using the agent.
3. The server key must work with Anthropic models (Messages API), not only OpenAI Responses. The operator configures the key's provider; the model list and default follow it. Target configuration on one site: an Anthropic key with Sonnet as default.

Context: `multiplayer-own-conversation-kind` (Decisions, result.md), `internal/gateway/multiplayer_inference_linux.go`, `internal/daemon/multiplayer_inference_linux.go`, `internal/host/site.go` (`multiplayer`), `docs/operations.md` "Experimental multiplayer key".

## Acceptance Criteria

- [x] Synthetic holder tests cover OpenAI and Anthropic hosted search with the configured server credential.
- [x] The native Pi fixture covers Anthropic search requests and discovers newly created multiplayer histories in its ordinary catalog.

## Comments

### 2026-12-10T18:05:14Z · @jari

(via conductor) Jari 10.12.2026: the site already has an Anthropic API key configured, intended exactly as the multiplayer key. After this lands and is released, the operator config points multiplayer at it with Sonnet as default.

## Resolution

### 2026-12-10T18:56:47Z · @issuectl

Adopted the reviewed implementation and completed focused race-enabled Go checks, contract validation, and all four multiplayer browser cases. See result.md for evidence and limits.
