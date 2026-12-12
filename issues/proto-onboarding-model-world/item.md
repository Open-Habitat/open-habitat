---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: open
priority: normal
related: ['@ai-provider-registry']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/onboarding-model-world
lane: unlaned
---

# Prototype: choose Chinese or Western AI models at setup

## What Jari asked (12.12.2026)

When a server is set up, the AI side should be able to be chosen as a whole:
"run this on Chinese models" or "run this on Western models". This is the
onboarding surface of `ai-provider-registry`, which has so far prototyped
Settings › Tekoäly (round 2, Pikavalinnat) and the model picker (round 3,
Yksi lista, in production behind an experimental card), but not onboarding.

## Builds on

- `ai-provider-registry` decisions: grouping by payment method; two regions
  (Maailma / Manner-Kiina, Qwen Singapore / Peking) with the same borders for
  every service; US services folded on a China server is enough; Kimi Code is
  a subscription with a key, SuperGrok is not offered (visible reason); one
  credential per Pi provider id.
- The existing onboarding: the administrator's onboarding settings
  (`ai_account.offer`: all / one option / site_key, the site AI key) and the
  person's own AI step (`PiOnboarding`).

## Next action

A prototype round (one area): the AI choice at setup, Chinese or Western
models, as the administrator sets it and as a new person then meets it.
