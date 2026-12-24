---
created: 2026-12-24
updated: 2026-12-24
type: feature
reporter: jari
status: open
priority: normal
related: ['@custom-ai-endpoint']
provenance: chat
source_ref: chat:2026-12-24/verda-ai-provider
preparation: pending
lane: ai-providers
lane_seq: 2
---

# Verda as an AI provider in Settings

Verda is a Finnish inference service that serves open-weight models, such as DeepSeek, Kimi and GLM, through OpenAI- and Anthropic-compatible endpoints. It bills per token and says it does not store prompts or replies beyond a short in-memory cache. For people who want an inexpensive model without sending their work to the model maker's own service, it is a useful route.

Today it cannot be used in Habitat. Pi can reach it through a provider added by hand to `~/.pi/agent/models.json`, but Habitat only knows the routes in `runtime/core/providerregistry/routes.json`:

- the model picker lists models only for registered routes (`internal/daemon/pi_models_helper.mjs`);
- a worker started from a conversation is refused, because the model check resolves only registered routes (`internal/daemon/worker_model_linux.go`);
- its key cannot be kept behind the key proxy (ADR 0044), whose hosts come from the same registry.

Unlike the other routes, Verda is not a provider built into Pi. Habitat therefore also has to supply the provider definition: address, API type, and each model's context window, input kinds, thinking levels and prices. Build that definition so that `custom-ai-endpoint` can use the same mechanism for an address a person types in.

## Acceptance Criteria

- [ ] A person can add a Verda key in Settings › AI and with `agent credential update`; the key is kept behind the key proxy and bound to Verda's host.
- [ ] Verda's models appear in the model picker with the right context window and thinking levels, and work in conversations, scheduled runs and workers.
- [ ] A site rule on AI providers applies to Verda like to any other route.
- [ ] A real tool-using turn is checked on at least one Verda model, including that cached input is reported.
- [ ] Verda's key format and terms for unattended use are checked from its own documentation and recorded.
