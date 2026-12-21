---
created: 2026-12-21
updated: 2026-12-21
type: improvement
status: testing
priority: normal
lane: model-chip-drop-model-glyph
preparation: ready
---

# Model chip shows only the provider logo, not the model symbol

## Description

Jari 21.12.2026: the conversation's model chip above the composer shows the provider logo (e.g. the Anthropic starburst), a model symbol (e.g. a pentagon) and the model name. The model symbol only clutters it; the provider logo is enough. Remove the model symbol from the chip; keep the provider logo and the name. Check where else the same glyph sits beside a provider logo (model picker rows, model field, workspace model tile) and drop it there too where the provider logo already identifies the model, so the model is shown the same way everywhere. Explicitly requested change: no prototype round.
