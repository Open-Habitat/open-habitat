---
created: 2026-12-10
updated: 2026-12-23
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9ggg3vkcevw3gkv2t7bhwqn/review-finding:sha1:9e3efebaea91623ba6372395898cf86a57271b96
review_source: ai-review
originating_run: 01m9ggg3vkcevw3gkv2t7bhwqn
originating_run_kind: spinoff
review_target: 92c47a6d3..ee9eecb6b
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: P2
review_confidence: High
labels:
- ai-review-model:gpt-6-astra
- ai-review-model:gemini-3.8-flash
lane: multiplayer
preparation: ready
---

# Anthropic multiplayer web search loses source citations

## Description

## Description

An Anthropic-backed multiplayer conversation can answer with hosted web search, but Pi drops the provider’s source citations. In `internal/daemon/multiplayer_inference.mjs`, the provider stream goes to the ordinary Anthropic adapter in the pinned Pi 1.9 runtime. The adapter handles text deltas but not `citations_delta`. A synthetic stream sent a text block and a citation containing a source URL; Pi produced the answer without the URL. The conversation view and native history both lose the provider-supplied source.

This makes even successful searches harder to verify. Carry validated source citations from the provider stream through Pi’s supported content and native history to the conversation view. Cover both the live answer and reopening history with a synthetic source URL. Keep the existing provider-tool and credential rules unchanged; citation handling must not fetch those URLs itself.

## Decisions

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted for implementation on Pi 1.10.
