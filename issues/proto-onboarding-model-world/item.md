---
created: 2026-12-12
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
related: ['@ai-provider-registry']
preparation: pending
provenance: chat
source_ref: chat:2026-12-12/onboarding-model-world
lane: unlaned
closed: 2026-12-12
closed_by: conductor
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

Round 2 (Oletus / Rajaus: the model world as onboarding default or as a
server-wide limit) is in `result.md`, recommending Oletus. Waiting for
Jari's choice; the proposed next step is onboarding implementation as
`ai-provider-registry` part 4.

## Decisions

### 2026-12-12T08:24:04Z · @jari

(via conductor) 12.12.2026: round 1 direction Maailma (the administrator sets server location and models: Chinese / Western / both; everything after is limited to it). Open: whether the world is only the onboarding default or a server-wide limit; next round prototypes that.

### 2026-12-12T09:18:27Z · @jari

(via conductor) 12.12.2026: round 2 direction Oletus. Location and model world are gateway-held server settings that shape onboarding and the order of what is offered; a person can still connect the other world's services in Settings › Tekoäly (folded, with the reason). Next: implementation as ai-provider-registry part 4.

## Resolution

### 2026-12-12T09:18:27Z · @conductor

Direction chosen (Maailma + Oletus); implementation is ai-provider-registry part 4.
