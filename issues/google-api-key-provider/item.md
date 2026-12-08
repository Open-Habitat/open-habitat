---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-0812/google-api-key-provider
lane: unlaned
preparation: ready
closed: 2026-12-08
commits:
- hash: '894728354'
  summary: 'feat: support personal Gemini API keys'
---

# Gemini through a Google API key

## Description

Maintainer decision 8.12.: no Google subscription support for now; add Google Gemini API-key support so a person can use Gemini models in Habitat with their own pay-as-you-go key, like the existing OpenAI, Anthropic and DeepSeek keys. Pi's pinned pi-ai already has provider 'google' using GEMINI_API_KEY; Habitat's pi_models_helper.mjs, pi_credentials_helper.mjs and contracts/v1/pi-credential-update.schema.json admit only OpenAI, Anthropic and DeepSeek (the schema requires an sk- key). See google-ai-subscription/research.md. Agreed next action: implement.
