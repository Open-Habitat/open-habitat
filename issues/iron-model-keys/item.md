---
created: 2026-12-11
updated: 2026-12-11
type: task
reporter: jari
status: done
priority: normal
lane: secret-egress
lane_seq: 9
blocked_by: ['@iron-web-search-token']
preparation: ready
closed: 2026-12-11
---

# Model-provider API keys behind the iron-proxy

Second step of ADR 0044: model-provider API keys (Anthropic, OpenAI, and the other API-key providers in Settings › AI) behind the same iron-proxy, so the key no longer sits in `~/.pi/agent/auth.json`.

## Done criteria
- Saving a provider API key in Settings or with the agent CLI writes it to iron; Pi gets the person's proxy token as that provider's key and reaches the provider through iron, conversations and Taskfleet workers alike.
- Existing keys in a person's home are moved on the next save or with an explicit move, and the home copy removed; the site AI key follows the same route as a site-wide key.
- OAuth and subscription sign-ins are untouched. Full gate green.

## Resolution

### 2026-12-11T15:08:04Z · @issuectl

Done; see result.md. Review fixes landed; the agent CLI credential update and a person's own Pi earlier on PATH are recorded there as decisions.
