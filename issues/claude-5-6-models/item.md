---
created: 2026-12-21
updated: 2026-12-21
type: task
status: testing
priority: normal
lane: claude-5-6-models
preparation: ready
---

# Use Claude Opus 5.6 and Sonnet 5.6 where Habitat defaults to the 5.5 models

## Description

Jari 21.12.2026: Anthropic has released Claude Opus 5.6 and Sonnet 5.6; Habitat should move from the 5.5 models to them. Today Habitat picks `claude-opus-5-5` as the Claude default after sign-in (`internal/daemon/pi_models_helper.mjs`) and Sonnet 5.5 for background work such as recaps; the bundled Pi / claude-bridge model catalog does not yet list 5.6.

Expected: the bundled runtime offers `claude-opus-5-6` and `claude-sonnet-5-6` (with correct context and output limits from Anthropic's published model data), new defaults use them, and a person's explicitly chosen 5.5 model keeps working until they change it (no silent substitution). Tests and contract examples follow.
