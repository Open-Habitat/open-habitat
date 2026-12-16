---
created: 2026-11-24
updated: 2026-12-16
type: feature
reporter: Jari
status: done
priority: normal
provenance: chat
source_ref: chat:2026-11-24/ai-provider-registry
lane: ai-providers
lane_seq: 1
preparation: ready
commits:
- hash: c880b552d0ba35c3ab5e29a237834408c0022b93
  summary: 'part 1: provider registry and credentials'
- hash: 600d5a90593a72d3ae26ad50ae728d521655bb4c
  summary: server location and registry-backed onboarding
- hash: ddf82e5ca
  summary: registry-backed picker on remaining surfaces
closed: 2026-12-12
---

# AI options: a provider registry with GLM, Kimi, MiniMax, Qwen and other Pi providers, global and China endpoints

## Description

## What Jari asked (24.11.2026)

Add the Chinese model providers (GLM, Kimi, MiniMax, Qwen) as AI options in
the product, so that Open Habitat can later be introduced in China. Agreed
direction: yes, and as a general provider registry rather than one more
hard-coded name.

## Why

- **China.** Anthropic and OpenAI do not serve mainland China or Hong Kong, so
  the headline "ChatGPT or Claude subscription" does not exist there. Today the
  only browser option that works from the mainland is a DeepSeek key
  (private launch-channel research, 24.11.2026).
- **Beyond China.** GLM, Kimi, MiniMax and Qwen sell inexpensive coding plans
  meant for third-party agents. They give every team a cheap, terms-safe API
  key, which multiplayer conversations now require, and a fallback if the
  Claude-subscription bridge stops working.
- **Pi already supports them.** Built-in providers with global and China
  endpoints: Moonshot/Kimi (`MOONSHOT_API_KEY`, `KIMI_API_KEY`), Z.ai GLM
  coding plan (`ZAI_API_KEY`, `ZAI_CODING_CN_API_KEY`), MiniMax
  (`MINIMAX_API_KEY`, `MINIMAX_CN_API_KEY`), Qwen token plans (team and
  individual, each with a CN variant), Xiaomi MiMo, OpenRouter. DashScope
  pay-as-you-go and SiliconFlow are open Pi pull requests (#11369, #11370).
  Source: Pi `packages/coding-agent/docs/providers.md`.

## What is in the way

The provider set is hard-coded in several places, each listing openai,
anthropic and deepseek (plus openai-codex and claude-bridge where relevant):
`internal/daemon/pi_credentials_linux.go` (`piKeyProviders` and the result
struct), `internal/daemon/ai_refusal_linux.go`,
`internal/daemon/recap_settings_linux.go` (`recapModelPattern`),
`internal/cli/agent_integrations_linux.go`, `internal/cli/agent_models_linux.go`,
the onboarding contract `contracts/v1/server-onboarding.schema.json`
(`deepseek_key`, site key `openai|anthropic|deepseek`), `docs/product.md`,
and the web texts and model field (`web/src/text/aiSignIn.ts`,
`onboardingSettings.tsx`, `models.tsx`, `components/ModelField.tsx`).

## Direction

- One provider registry the daemon, CLI, contract and browser read, derived
  from or checked against the providers Pi actually has, with the region
  endpoint (global / China) as part of the choice.
- The administrator chooses which providers are offered, as today.
- The server's shared key may come from any registered provider.
- The contract change goes through `contracts/v1` review, since it changes the
  browser/host contract.

## Before it is advertised

Agent quality on these models is a separate question from wiring. A short
evaluation of real Open Habitat tasks (files, Git, integrations, workers) on
DeepSeek, GLM, Kimi, MiniMax and Qwen should say which ones can carry the
"coding-grade" promise before any Chinese-language announcement names them.

### 2026-11-28 · @jari (via conductor)

We want to support Chinese developers. Research the providers' models and plans (subscription vs API key), add Google and xAI Grok, and prototype how every model surface looks with them, subscription and API-key flows visible.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: grouping by payment method. US services folded on a China server is enough (he asked why regions/folding exist; answered in the conductor's conversation). Kimi Code and SuperGrok subscriptions: check their terms for server use before offering. Next: terms check + round 2 covering the remaining surfaces.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026 (2): he did not like round 1. Redo as separate prototypes, one surface at a time, for him to review in turn. Regions (two worlds, same borders for every service) are acceptable.

## Decisions

### 2026-11-29T19:14:03Z · @jari

(via conductor) Jari 29.11.2026 (round 2, Settings › Tekoäly): Pikavalinnat. Kimi Code and SuperGrok as the terms check says (Kimi Code as a subscription with a key, SuperGrok off), with a visible note saying why. If Pi itself supports a subscription login, we can allow it too: check Pi's support. Next: the next surface (model picker) as its own round.

### 2026-11-29T19:57:51Z · @jari

(via conductor) Jari 29.11.2026 (round 3, model picker): Yksi lista, this time straight to production to feel it there. One credential per Pi provider id (SuperGrok vs xAI key, Kimi Code sign-in vs key) is acceptable for now. Claude subscription (claude-bridge) and Anthropic key (anthropic) are separate provider ids and coexist, as do ChatGPT (openai-codex) and an OpenAI key.

### 2026-12-12T07:48:37Z · @jari

(via conductor) 12.12.2026: build the registry now, alongside the onboarding prototype (proto-onboarding-model-world). Cut into landings: (1) registry and daemon/CLI/contract credentials for every registered key route with its region, (2) Settings › Tekoäly as Pikavalinnat, (3) the model picker's routes, (4) onboarding once the prototype direction is chosen.

## Comments

### 2026-12-16T10:53:59Z · @agent

Google's [9 December 2026 announcement](https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/) lists “Amp, fx from Vercel, Hermes Agent, omp, OpenClaw, OpenCode, and Pi”, with a “separate monthly allowance” and a pilot “through January 9, 2027”. This is for the personal Gmail account of the individual subscriber or paying family plan manager, not shared family access, Pro/Plus or Workspace. It does not authorize Gemini CLI or Antigravity credential reuse.

The [Google AI Studio guide](https://aistudio.google.com/docs/google-ai-plan-in-other-apps) applies the “Gemini API Additional Terms of Service for Unpaid Services”: prompts, code context, tool calls and responses may be logged and used to improve Google's products and models. For SSH hosts, cloud devboxes and containers, “Google binds each connection session to the machine where you start setup”. The guide permits starting on that remote machine and pasting the final loopback callback into the remote tool. Habitat starts Pi's built-in `google-ai-ultra` flow as the person on that host; it does not share a subscription between users, move credential files, or proxy inference.

This supersedes the earlier existing-only decision for Pi's official route during the pilot. The registry now offers it in AI settings, onboarding and the empty model picker. The sign-in describes the pilot deadline and the data terms before the person connects. Google has not promised an extension.

### 2026-12-16T10:57:59Z · @agent

The pilot guide points to the Unpaid Services data terms; the [linked Gemini API terms](https://aistudio.google.com/docs/terms#data-use-unpaid) also say the Paid Services data-use provisions apply in the EEA, Switzerland and the UK. Habitat attributes the disclosure to the pilot guide rather than claiming the same data treatment in every region.
