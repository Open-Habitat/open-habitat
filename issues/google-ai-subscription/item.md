---
created: 2026-12-05
updated: 2026-12-16
type: feature
status: done
priority: normal
provenance: other
provenance_detail: Maintainer request
source_ref: maintainer:google-ai-subscription-support
lane: unlaned
closed: 2026-12-10
---

# Use a Google AI subscription in Habitat

## Description

Support using personal Google AI subscriptions in Habitat, with Ultra as the first real-account acceptance test and Pro checked separately. Subscription-backed use, not merely a Gemini API key or separately metered API billing. First action: identify the officially supported integration path and prepare an isolated real-account test; verify sign-in, a model reply and what quota or billing was used, without enabling paid overage. No product implementation until the supported path is understood.

## Decisions

### 2026-12-08T06:21:51Z · @jari

(via conductor) The maintainer has no Google AI subscription yet, so the standalone Antigravity CLI test waits until one exists. Live tests of this kind run on the Sol worker profile.

### 2026-12-10T09:42:00Z · @jari

(via conductor) Jari 10.12.: Pi 1.9.0 adds a supported Google AI Ultra plan sign-in (/login google-ai-ultra). Take Pi 1.9.0 into use and offer that sign-in in Habitat. This replaces the ACP/Antigravity route recommended in research.md for now. The maintainer tries it with his own Ultra subscription; he signs in himself.

### 2026-12-10T17:29:13Z · @jari

(via conductor) Jari 10.12.2026: done without a separate live sign-in test; the sign-in is Pi's own feature and works through Pi. Closed.

## Comments

### 2026-12-10T10:42:53Z · @agent

Implemented in the series ending with the Google plan sign-in review fixes; result.md has the verification, what was not verified and the decisions. Waiting for the maintainer's own real Ultra sign-in.

### 2026-12-16T10:53:59Z · @agent

The provider registry now offers new connections via Pi’s built-in Google AI Ultra sign-in again. See `ai-provider-registry` for the official pilot terms, remote sign-in evidence and the January 9, 2027 deadline. No live Google account was connected in automated checks.
