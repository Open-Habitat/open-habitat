---
created: 2026-12-05
updated: 2026-12-08
type: feature
status: untriaged
priority: normal
provenance: other
provenance_detail: Maintainer request
source_ref: maintainer:google-ai-subscription-support
---

# Use a Google AI subscription in Habitat

## Description

Support using personal Google AI subscriptions in Habitat, with Ultra as the first real-account acceptance test and Pro checked separately. Subscription-backed use, not merely a Gemini API key or separately metered API billing. First action: identify the officially supported integration path and prepare an isolated real-account test; verify sign-in, a model reply and what quota or billing was used, without enabling paid overage. No product implementation until the supported path is understood.

## Decisions

### 2026-12-08T06:21:51Z · @jari

(via conductor) The maintainer has no Google AI subscription yet, so the standalone Antigravity CLI test waits until one exists. Live tests of this kind run on the Sol worker profile.
