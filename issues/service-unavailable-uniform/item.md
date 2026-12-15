---
created: 2026-12-09
updated: 2026-12-16
type: improvement
reporter: conductor
status: testing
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

### 2026-12-15T21:37:28Z · @sana-worker

#### Sana migration, part 2: integration inventory and GitHub connection checks

The table below supersedes the part 1 progress table. No retry, reconnect, check, route, or write changed. Explicit service checks are not retries of a Git operation. A failed quota read is distinct from a confirmed shortage; only the former uses Sana.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — conversation, transcript, recap | `model-native-retry`, `model-limit-chat`, `model-key-proxy`, `model-server-key-refused`, `model-recap-failure`. `model-turn-unclassified`: transcript row done; rail activity label unchanged. |
| Migrated in conversation; settings and bell remain | `model-auth-claude-bridge`, `model-auth-openai-codex`, `model-auth-google-ai-ultra`, `model-auth-openai`, `model-auth-anthropic`, `model-auth-deepseek`, `model-auth-google`: composer repair and saved failure done. |
| Migrated — integrations | `sync-pass-remote`, `sync-pass-generic`, `sync-service-unreachable`, `sync-service-login`, `sync-supervisor-restart`, `sync-first-incomplete`, `integration-oauth-page`, `integration-level-sync`, `integration-level-revoke`, `integration-password-probe`, `integration-runtime-config`, `integration-list-read`, `integration-folder-list`. Part 2 adds unavailable provider tiles, partial or unreadable account inventories, first-sync quota-read failures in the dialog and account card, and failed reads in the synced-folder browser. The folder browser keeps its existing retry; integration-wide controls still belong to the account. |
| Migrated in integrations; other writes remain | `integration-write-unknown`: integration sign-in/password/iCloud dialogs and account remove/cancel/stop notices done; code-host dialogs and other write surfaces remain. |
| Migrated — GitHub connection checks and repair, with bell exception | `github-check-outage`, `github-check-timeout`, `github-check-error`, `github-auth-verifying`, `github-auth-expired`: native connection settings and applicable inline notices in conversations and repository finders. The bell still uses its existing aggregate item layout for outage and expiry; imported-workspace summaries remain consequence text rather than repeating the same connection row on every clone. |
| Remaining — code-host operations and workspace Git | `github-repo-read`, `github-member-lookup`, `github-publish-unknown`, `forge-api-unreachable`, `forge-api-access`, `forge-push-check-unproven`, `forge-repo-list`, `git-fetch-read`, `git-clone-job`, `git-trash-remote-read`. An unreadable local forge login inventory is already migrated under `integration-list-read`; forge API checks and token dialogs are not. |
| Remaining — other model surfaces | `model-catalog-unread`, `model-schedule-throttle`, `model-schedule-access`, `model-icon-failure`, `model-offer-read`. |
| Remaining — tool results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. Use typed operation evidence; do not infer an outcome by matching prose in tool output. |
| Remaining — browser, workers, own machines | `browser-viewer-lost`, `browser-control-unknown`, `browser-control-not-sent`, `worker-taskfleet-read`, `worker-taskfleet-guard-read`, `worker-pr-read`, `own-machine-offline`, `own-machine-unknown-write`. |
| Remaining — speech, search, messaging, releases | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`, `search-key-probe`, `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`, `release-metadata`. |
| No inline row by design | The 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. The Habitat connection banner remains the app frame’s notice. |

Next pass: finish forge cards/dialogs and repository/workspace Git operations before taking on another group. Keep the issue open.

### 2026-12-15T22:06:55Z · @sana-worker

#### Sana migration, part 3: forge credentials and workspace Git

The table supersedes part 2. Rows reuse the same four status labels. No writes, reads, polling cadence, retry rules, or access decisions changed. Persistent account, fetch and publish controls stay mounted so a new status does not move keyboard focus or break the return from a dialog. Existing actions specific to a failure, such as retrying a confirmed clone failure or rechecking the repository chooser, are on the row.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — conversations and recap | `model-native-retry`, `model-limit-chat`, `model-key-proxy`, `model-server-key-refused`, `model-recap-failure`. `model-turn-unclassified`: transcript done; rail activity label unchanged. |
| Migrated in conversation; settings and bell remain | `model-auth-claude-bridge`, `model-auth-openai-codex`, `model-auth-google-ai-ultra`, `model-auth-openai`, `model-auth-anthropic`, `model-auth-deepseek`, `model-auth-google`. |
| Migrated — integrations | `sync-pass-remote`, `sync-pass-generic`, `sync-service-unreachable`, `sync-service-login`, `sync-supervisor-restart`, `sync-first-incomplete`, `integration-oauth-page`, `integration-level-sync`, `integration-level-revoke`, `integration-password-probe`, `integration-runtime-config`, `integration-list-read`, `integration-folder-list`. |
| Migrated in integrations and code hosts; other writes remain | `integration-write-unknown`: integration sign-in/password/iCloud and remove/cancel/stop notices, Gitea and GitLab connect/replace dialogs and repair/disconnect results. |
| Migrated — GitHub connection checks and repair, with bell exception | `github-check-outage`, `github-check-timeout`, `github-check-error`, `github-auth-verifying`, `github-auth-expired`. The bell still uses the aggregate item layout for outage and expiry. Imported-workspace summaries remain consequence text rather than repeating the connection row for every clone. |
| Migrated — forge checks and lists | `forge-api-unreachable`, `forge-api-access`, `forge-push-check-unproven`, `forge-repo-list`: Gitea and GitLab cards and form errors, missing GitLab token details, and failed/partial per-forge lists. TLS, redirects and scope guidance in credential settings stay distinct. |
| Migrated — GitHub reads, publish and fetch | `github-repo-read`, `github-member-lookup`, `github-publish-unknown`, `git-fetch-read`, `git-trash-remote-read`: repository lists and failed name lookup, single and batch user lookup and sign-in membership, publish and fetch outcomes, and the notice when a failed remote check leaves a workspace in Trash. A name already offered as an unchecked onboarding default stays a selectable result, not a row with a new action. |
| Migrated — finished clone failures; queued-start exception | `git-clone-job`: settled job failures and onboarding clone problems use the row; progress, cancellation and rail summaries keep their roles. A queued start that lost its response keeps its original presentation and recovery action until `clone-start-readback-before-retry` can change the retry rule. |
| Remaining — other model surfaces | `model-catalog-unread`, `model-schedule-throttle`, `model-schedule-access`, `model-icon-failure`, `model-offer-read`. |
| Remaining — tool results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. Use typed operation evidence, not prose matching. |
| Remaining — browser, workers, own machines | `browser-viewer-lost`, `browser-control-unknown`, `browser-control-not-sent`, `worker-taskfleet-read`, `worker-taskfleet-guard-read`, `worker-pr-read`, `own-machine-offline`, `own-machine-unknown-write`. |
| Remaining — speech, search, messaging, releases | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`, `search-key-probe`, `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`, `release-metadata`. |
| No inline row by design | The 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. |

Next pass: browser, workers and own machines are a coherent group. Keep the issue open.

### 2026-12-15T22:23:59Z · @sana-worker

#### Sana migration, part 4: model settings, notifications and scheduled runs

This table supersedes part 3. The settings and bell now use the same presentation as conversations for confirmed model sign-in and key refusals. An unreadable sign-in or model list does not count as a refusal. A finished scheduled run is reported as history, not as evidence that the next run is blocked. Reads, writes, retries, focus targets for dialog return and ownership of actions did not change.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — conversations and recap | `model-native-retry`, `model-limit-chat`, `model-key-proxy`, `model-server-key-refused`, `model-recap-failure`. `model-turn-unclassified`: transcript done; the rail retains its short activity label. |
| Migrated — model credentials | `model-auth-claude-bridge`, `model-auth-openai-codex`, `model-auth-google-ai-ultra`, `model-auth-openai`, `model-auth-anthropic`, `model-auth-deepseek`, `model-auth-google`: composer, saved failure, credential settings and the bell. Last observations that a model failed on a key (without a current credential refusal) keep their separate presentation. |
| Migrated — other model surfaces | `model-catalog-unread`, `model-offer-read`, `model-schedule-throttle`, `model-schedule-access`, `model-icon-failure`: model pickers, the workspace start blocker, AI settings reads, schedule quota and access notices, and workspace icon suggestions. Failed AI settings or credential saves that already require rereading show an uncertain outcome. Local image validation is not a model failure. |
| Migrated — integrations | `sync-pass-remote`, `sync-pass-generic`, `sync-service-unreachable`, `sync-service-login`, `sync-supervisor-restart`, `sync-first-incomplete`, `integration-oauth-page`, `integration-level-sync`, `integration-level-revoke`, `integration-password-probe`, `integration-runtime-config`, `integration-list-read`, `integration-folder-list`. |
| Migrated — integration and code-host writes | `integration-write-unknown` in integration sign-in/password/iCloud and remove/cancel/stop notices, and Gitea/GitLab connect, replace, repair and disconnect. Other write surfaces are listed with their own cases below. |
| Migrated — GitHub status and repair | `github-check-outage`, `github-check-timeout`, `github-check-error`, `github-auth-verifying`, `github-auth-expired`. Outage and expiry now also use the row in the bell. Imported-workspace summaries still show consequences without duplicating a connection row on every clone. |
| Migrated — forge checks, GitHub reads and Git operations | `forge-api-unreachable`, `forge-api-access`, `forge-push-check-unproven`, `forge-repo-list`, `github-repo-read`, `github-member-lookup`, `github-publish-unknown`, `git-fetch-read`, `git-trash-remote-read`. `git-clone-job`: settled failures done; the queued-start exception stays with `clone-start-readback-before-retry`. |
| Remaining — browser, workers, own machines | `browser-viewer-lost`, `browser-control-unknown`, `browser-control-not-sent`, `worker-taskfleet-read`, `worker-taskfleet-guard-read`, `worker-pr-read`, `own-machine-offline`, `own-machine-unknown-write`. |
| Remaining — speech, search, messaging, releases | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`, `search-key-probe`, `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`, `release-metadata`. |
| Remaining — tool results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. Use typed operation evidence, not prose matching. |
| No inline row by design | The 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. |

Next pass: browser, workers and own machines. Keep the issue open.

### 2026-12-15T22:44:54Z · @sana-worker

#### Sana migration, part 5: server browser, workers and own machines

This table supersedes part 4. A lost viewer offers the existing viewer reconnect; it says nothing about the remote page. An unconfirmed browser or machine command does not offer replay. A stale worker keeps its last known state; only the status read repeats. The storage guard still blocks deletion until its existing checks pass. No request, retry, or access rule changed.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — conversations and recap | `model-native-retry`, `model-limit-chat`, `model-key-proxy`, `model-server-key-refused`, `model-recap-failure`. `model-turn-unclassified`: transcript done; the rail retains its short activity label. |
| Migrated — model credentials | `model-auth-claude-bridge`, `model-auth-openai-codex`, `model-auth-google-ai-ultra`, `model-auth-openai`, `model-auth-anthropic`, `model-auth-deepseek`, `model-auth-google`: composer, saved failure, settings and bell. Last observations that a model failed on a key without a current credential refusal keep their separate presentation. |
| Migrated — other model surfaces | `model-catalog-unread`, `model-offer-read`, `model-schedule-throttle`, `model-schedule-access`, `model-icon-failure`. |
| Migrated — integrations | `sync-pass-remote`, `sync-pass-generic`, `sync-service-unreachable`, `sync-service-login`, `sync-supervisor-restart`, `sync-first-incomplete`, `integration-oauth-page`, `integration-level-sync`, `integration-level-revoke`, `integration-password-probe`, `integration-runtime-config`, `integration-list-read`, `integration-folder-list`. |
| Migrated — integration and code-host writes | `integration-write-unknown` in integration sign-in/password/iCloud and remove/cancel/stop notices, and Gitea/GitLab connect, replace, repair and disconnect. Other write surfaces are listed with their own cases. |
| Migrated — GitHub status and repair | `github-check-outage`, `github-check-timeout`, `github-check-error`, `github-auth-verifying`, `github-auth-expired`, including the applicable bell notices. Imported-workspace summaries show consequences without duplicating connection rows. |
| Migrated — forge checks, GitHub reads and Git operations | `forge-api-unreachable`, `forge-api-access`, `forge-push-check-unproven`, `forge-repo-list`, `github-repo-read`, `github-member-lookup`, `github-publish-unknown`, `git-fetch-read`, `git-trash-remote-read`. `git-clone-job`: settled failures done; the queued-start exception stays with `clone-start-readback-before-retry`. |
| Migrated — server browser | `browser-viewer-lost`, `browser-control-unknown`, `browser-control-not-sent`. Viewer loss, unconfirmed commands, and paste that did not leave the browser are separate. Normal stopped state, site errors and local clipboard permissions are unchanged. |
| Migrated — workers and storage guard | `worker-taskfleet-read`, `worker-taskfleet-guard-read`, `worker-pr-read`: stale worker conversation and panels, unreadable run status in the process result, workspace deletion guard, and the worker panel's PR note. Ordinary wait outcomes and worker history or terminal notices keep their roles. |
| Migrated — own machines | `own-machine-offline`, `own-machine-unknown-write`: initial list read, unreachable machines and SSH checks, and unconfirmed changes in the page and wizard. Host-key, local setup and login refusals remain distinct. |
| Remaining — speech, search, messaging, releases | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`, `search-key-probe`, `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`, `release-metadata`. |
| Remaining — tool results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. Use typed operation evidence, not prose matching. |
| No inline row by design | The 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. |

Next pass: speech, search, messaging and releases. Keep the issue open.

### 2026-12-15T22:57:57Z · @sana-worker

#### Sana migration, part 6: dictation, search, messaging and releases

This table supersedes part 5. The pass changes presentation and copy, not commands, retries, polling or access checks. An unconfirmed change is not a failed probe. Only the active dictation reconnect and the existing pairing poll say Habitat will try again on its own.

| Status | Inventory IDs and scope |
| --- | --- |
| Migrated — conversations and models | Conversation, transcript and recap failures; model credentials in the composer, saved history, settings and bell; model availability, scheduled runs and icon suggestions. The rail retains its summary label and historical key observations remain separate. |
| Migrated — integrations, code hosts and workspace Git | Integration account and provider variants, folder reads, writes, GitHub status and bell, forge checks and lists, repository and membership reads, publish, fetch, Trash remote check and settled clone failures. Queued clone-start recovery remains with `clone-start-readback-before-retry`. |
| Migrated — browser, workers and own machines | Viewer reconnect and browser control outcomes; worker reads, deletion guard and PR note; unreachable machines and unconfirmed machine changes. |
| Migrated — dictation and Soniox settings | `speech-soniox-start`, `speech-soniox-stream`, `speech-soniox-credential-limit`, `speech-key-probe`. Active reconnect, ended dictation, key refusal, limit and balance stay distinct. Personal and shared key probes and reads use the row; uncertain writes retain the existing reread. Microphone and local setup notices stay as they were. |
| Migrated — search key settings | `search-key-probe`. Personal and shared key reads, distinct test refusals and unconfirmed changes. The previous observation of a key refusal during an agent search is not a new tool-result diagnosis. |
| Migrated — messaging settings | `messaging-status-runtime`, `messaging-unavailable`, `messaging-link-unknown`. An unreadable status, an unavailable connection, operator intervention, expired pairing and an unconfirmed change stay distinct. Disconnect remains available where it was before; an unconfirmed write does not introduce a replay action. |
| Migrated — release information | `release-metadata`. Unavailable, stale and not comparable use the row; the persistent recheck still reads release metadata, not the person's GitHub connection. |
| Remaining — tool results, typed evidence required | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`, `messaging-send-unknown`. The Microsoft relay currently uses one RPC code for several errors and the history projection does not expose a typed provider outcome. Messaging has a `delivery_unknown` outcome at the relay, but history does not project it as trusted typed evidence. Carry it across the relevant tool boundary; do not infer either from output prose, and leave old untyped results alone. |
| No inline row by design | The 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. |

Keep the issue open for the tool-result pass.

### 2026-12-15T23:24:32Z · @sana-worker

#### Sana migration, part 7: tool results and final inventory

| Status | Inventory scope |
| --- | --- |
| Migrated — conversations and models | Conversation, transcript and recap failures; credentials in the composer, history, settings and bell; model availability, scheduled runs and icon suggestions. The rail retains its summary label and historical key observations remain separate. |
| Migrated — integrations, code hosts and workspace Git | Account and provider variants, folder reads, writes, GitHub status and bell, forge checks and lists, repository and membership reads, publish, fetch, Trash's remote check and settled clone failures. Queued clone-start recovery keeps its existing presentation until `clone-start-readback-before-retry` can change the retry rule. |
| Migrated — browser, workers and own machines | Viewer reconnect and browser control outcomes; worker reads, deletion guard and PR note; unreachable machines and unconfirmed machine changes. |
| Migrated — dictation, search, messaging settings and release information | All cases in the part 6 table; active reconnects and polls stay distinct from failed reads and unconfirmed writes. |
| Migrated — Microsoft MCP results | `microsoft-mcp-unknown-write`, `microsoft-mcp-failed-read`, `microsoft-mcp-start`, `microsoft-mcp-queue`. The relay identifies the failure, and a lost reply uses the dispatched tool's read/write annotation. No reply is treated as proof a change failed. Discovery errors without a tool result retain their existing handling; so do refusals, unsent calls and old untyped output. |
| Migrated — messaging sends | `messaging-send-unknown`: typed Signal and WhatsApp outcomes, distinct from a request that was not sent. Pi registration remains with `messaging-pi-entry`. |
| No inline row by design | All 47 `habitat-frame`, `keep-existing`, `no-row`, and `not-yet-observable` cases stay as marked in `row-cases.json`. No remaining inventory migration. |

Tool outcome rows appear at the tool card live and in history. If Pi runs the calls within a script, the rows stay on the script's result, even if the script caught the errors and completed. Original tool output remains expandable. No approval, retry, or readback action was added or changed.

**What to try:** In a synthetic conversation, compare a Microsoft read with an unconfirmed change. A Signal or WhatsApp send with unknown delivery should ask you to check the chat, without a resend button. Reload at desktop and phone width: the rows should stay with their tool; an old result with the same error text should not acquire one.
