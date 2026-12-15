---
created: 2026-12-09
updated: 2026-12-15
type: improvement
reporter: conductor
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-0812/service-unavailable-uniform
lane: service-unavailable-uniform
preparation: ready
collision: [service-failure-row]
---

# One way to show that an external service is not answering

## Description

Maintainer 9.12.: when an external service (GitHub, Microsoft, Google, any integration or model provider) does not answer, Habitat should react the same way everywhere, with one generic error pattern, instead of each integration designing its own. Inventory how the product shows unreachable services today and propose one pattern. Not scheduled; design first.

## Decisions

### 2026-12-09T20:39:34Z · @jari

(via conductor) Jari 9.12.: plan how to do this: first general ideation, then prototype rounds based on it.

### 2026-12-15T08:18:57Z · @maintainer

Use Rivi from 2026-12-15-palveluhairio-psh7w1, not Kiire or Kortti. First map all actual service failure cases and their messages in the current product. Then refine the compact row against that inventory in an interactive prototype. No production changes.

### 2026-12-15T09:10:35Z · @maintainer

Preferred direction: Sana (2) in 2026-12-15-hairiorivi-dxwfq1. Keep the compact row with a leading status column (Habitat hoitaa, Odottaa sinua, Tulos epävarma, Tiedoksi) and the action at the right edge. This selects the presentation, not blanket approval of all proposed copy or new retry behavior.

### 2026-12-15T15:23:53Z · @jari

15.12.2026 (via conductor): implement Sana (direction 2 of 2026-12-15-hairiorivi-dxwfq1) in the product. One shared compact row component with the leading status word (Habitat hoitaa, Odottaa sinua, Tulos epävarma, Tiedoksi) and the action at the right edge; migrate the inventoried cases in row-cases.json/row-cases.md to it. Keep each case's existing behaviour and retries; only presentation and copy change, copy written per case in plain language. New retry behaviour stays out of scope and is filed separately if a case needs it.

## Agent Runs

### 2026-12-15T15:43:55Z · @sana-worker

#### Sana migration: conversation and integrations

The shared row is in the web client. The rows below describe what landed and what still needs its own surface pass. Source states, ownership, retry schedules and commands did not change. Check and sign-in controls that apply to an entire integration account still belong to that account, not to an individual service row. The same applies to the recap card’s persistent controls.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — active conversation, transcript, recap | `model-native-retry`, `model-limit-chat`, `model-key-proxy`, `model-server-key-refused`, `model-recap-failure`. Native retry shows only while the attempt is active; a saved limit still shows its known reset information. |
| Migrated in conversation; other locations remain | `model-turn-unclassified`: transcript row done; rail activity label unchanged. `model-auth-claude-bridge`, `model-auth-openai-codex`, `model-auth-google-ai-ultra`, `model-auth-openai`, `model-auth-anthropic`, `model-auth-deepseek`, `model-auth-google`: composer repair and saved failure done; bell and credential settings retain their existing layouts. |
| Migrated — integration account cards, reads, and connect flows | `sync-pass-remote`, `sync-pass-generic`, `sync-service-unreachable`, `sync-service-login`, `sync-supervisor-restart`, `sync-first-incomplete`, `integration-oauth-page`, `integration-level-sync`, `integration-level-revoke`, `integration-password-probe`. Network probes stay distinct from a refused credential or a lost write response. |
| Migrated in integrations; other locations remain | `integration-runtime-config`: saved account card done; provider availability tile remains. `integration-list-read`: top-level integrations, data, server and onboarding read failures done; provider-specific partial inventories remain. `integration-write-unknown`: integration sign-in/password/iCloud dialogs and account remove/cancel/stop notices done; code-host dialogs and other write surfaces remain. |
| Remaining — other model surfaces | `model-catalog-unread`, `model-schedule-throttle`, `model-schedule-access`, `model-icon-failure`, `model-offer-read`. |
| Remaining — folder selection | `integration-folder-list`: the first-sync selection flow remains separate from the migrated read failures on the data page. |
| Remaining — tool results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. Use typed operation evidence; do not infer an outcome by matching prose in tool output. |
| Remaining — code hosts and workspace Git | `github-check-outage`, `github-check-timeout`, `github-check-error`, `github-auth-verifying`, `github-auth-expired`, `github-repo-read`, `github-member-lookup`, `github-publish-unknown`, `forge-api-unreachable`, `forge-api-access`, `forge-push-check-unproven`, `forge-repo-list`, `git-fetch-read`, `git-clone-job`, `git-trash-remote-read`. |
| Remaining — browser, workers, own machines | `browser-viewer-lost`, `browser-control-unknown`, `browser-control-not-sent`, `worker-taskfleet-read`, `worker-taskfleet-guard-read`, `worker-pr-read`, `own-machine-offline`, `own-machine-unknown-write`. |
| Remaining — speech, search, messaging, releases | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`, `search-key-probe`, `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`, `release-metadata`. |
| No inline row by design | All 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. The Habitat connection banner remains the app frame’s notice. |
