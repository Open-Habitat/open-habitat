---
created: 2026-12-15
updated: 2026-12-15
type: feature
status: open
priority: normal
provenance: other
provenance_detail: Implementation follow-up to the maintainer-selected Kortissa flow, pending ADR 0048 approval
source_ref: taskfleet:01m9x4wem692qat6jc8nnvdptz/implementation:m365-pin-folder-sync
originating_run: 01m9x4wem692qat6jc8nnvdptz
originating_run_kind: technical-decision
preparation: ready
lane: m365-pin-sync
lane_seq: 1
collision: [internal/daemon/integrations/microsoft_linux.go, runtime/profiles/integrations/microsoft-native.mjs]
---

# Keep one OneDrive or SharePoint folder per connection in sync from the Microsoft account card

## Description

A person who works repeatedly on a Microsoft folder needs real files even with the browser closed. Today edits to on-demand downloads stay local, and a path alone cannot tell an agent which version is safe to upload.

[ADR 0048](../../docs/decisions/adr-0048-microsoft-folder-pinning.md) is accepted. This follows `m365-pin-folders`. Use [Kortissa, direction 1](../../design-system/prototypes/rounds/2026-12-15-kiinnitys-asetuksissa-ap9tpt/NOTES.md) and its add and stop dialogs, not a new sign-in step.

- Prove conditional writes at commit on both services before enabling replacements. Implement the approved same-UID adapter and catalog lifecycle, fetch receipts and crash-safe reconciliation for one folder per connection. Never sync a legacy root twice.
- Show size, reuse, destination and home room before confirmation. Offer fitting subfolders. Move verified downloads without refetching; let the person keep edits separate or push against the reviewed cloud version.
- Show copying, pending work, truthful two-way status and Sana recovery actions. Stop only after pending writes are verified, then keep or remove the local copy as chosen. Never delete in Microsoft.
- Deliver schema and generated bindings, the service-row UI and agent guidance. Run the ADR’s first-cut test plan, including concurrent edits, offline restart, quota failure and both stop outcomes. If commit-time protection fails, bring the evidence back before shipping.

## Remaining before the Kortissa experiment

The private picker resolves opaque, expiring choices against the signed-in connection. It lists OneDrive for Business and document libraries in followed SharePoint sites, and browses ordinary folders without treating navigation as a complete quote. The quote still comes from drive-root delta and uses the installed quota policy. The private lifecycle view distinguishes copying, waiting, published, stopping, retired, stopped and invalidated, with a last completed pass in the current job and a flag for creates awaiting verification. It does not claim that a completed pass means every file is current. Explicit local archival moves the private transaction out of the active slot and preserves its journal and staged bytes. A kept folder stays in place, and the next offer chooses a new destination if that path is occupied. Removing a pin retires its directory without erasing it, so late writes stay recoverable and retained files still count against home quota. Neither action deletes or replaces cloud files.

- Finish local status and recovery before exposing the picker. Show pending counts, local/cloud collisions, held and uncertain creates, and retained-copy locations. Preserve the last successful check across restarts. Add explicit read-back and retained-copy recovery actions; never blindly replay an uncertain create. Bind archive confirmations to the reviewed transaction and make retained copies and archived stages findable after an interrupted response.
- Publish the daemon API from the schema and regenerate the bindings. Wire the private navigation, quota quote and both stop choices into the default-off Kortissa experiment under the Microsoft service row. Add Finnish/English Sana states (including a partial library list), agent guidance, and the experiment-on and experiment-off desktop and phone browser journeys. Keep it hidden until the flow is complete.
- Defer empty-file creation, safe cleanup of obsolete empty directories, compaction of stale common versions and retired-path guards, and the handling of editor temporary files other than Office lock files. Prove that any empty-file path is fail-on-conflict before enabling it. New-file uploads remain limited to the selected root, where they do not depend on a non-atomic descendant ancestry check.
- Verified on-demand fetch receipts and reuse and a real quota-exhaustion probe are still outstanding. Keep cloud-file replacement disabled until the separate final-commit proof on both services; this cut used synthetic Graph only.

## Decisions

### 2026-12-15T16:22:59Z · @jari

15.12.2026 (via conductor): ADR 0048 approved. Implement in the ADR's order. The two-writer conditional-write proof may run in disposable folders on the maintainers' approved Microsoft test site for write and edit tests; nothing outside a disposable test folder is touched. If commit-time protection cannot be shown, bring the evidence back before enabling replacement.

## Comments

### 2026-12-15T16:35:07Z · @agent

ADR 0048 is marked accepted. The approved Microsoft files relay returned no callable tools or schemas on this run, so no disposable folder or upload session was created, no cloud data changed, and no other credentials were used. This is a route limitation, not evidence that Microsoft accepts a stale commit. The remaining replacement gate is a real two-writer final-commit rejection on both OneDrive for Business and SharePoint, including verifying the winning bytes, create collisions, and read-back after a lost final reply. Do not enable replacement on the strength of a session-creation check.

This cut delivers only the bounded drive-root inventory primitive: last ID occurrence wins, folder membership follows parent IDs, and missing, ambiguous, expired, cancelled or over-budget scans expose no partial result. Synthetic fixtures passed the integration package race tests; independent review found no behavior defect. Nothing calls the primitive in production, so the feature remains hidden and neither downloads nor writes are enabled. The native Graph/cache handoff, receipts and journal, quota and local reconciliation, create-only uploads, both stop paths, contracts, Kortissa and the bilingual browser journeys remain open.

### 2026-12-15T16:50:03Z · @agent

Round 2 leaves a private, metadata-only Graph inventory path. It reads a full bounded drive-root delta sequence through the pinned MSAL account, rejects read-only or changed bindings and drives with an existing legacy pass, and feeds the ID-based ancestry check. No browser route or catalog job calls it; there is no experiment switch or user-facing pin yet. Nothing transfers file content, starts a pin, or writes to Microsoft. Tests use synthetic Entra/Graph only; the live replacement proof was not retried.

The next cut still needs the transfer handoff (resume MCP before file I/O), fetch receipts and crash-safe journal, cancellation on account change and the catalog start/stop lifecycle. Build quota/free-space admission, local copy and restartable polling on that foundation; add fail-on-conflict creation with read-back after an uncertain result, preserve edits to existing items separately, and implement both stop choices without cloud deletions. The full estimate and fitting-child flow, contracts, default-off Kortissa experiment and Sana states in Finnish and English, agent guidance, and desktop/phone acceptance journeys are also outstanding. Leave replacement disabled and the issue open until the two-writer final-commit proof exists on both services.

### 2026-12-15T17:02:35Z · @agent

Round 3 adds a private, bounded single-file read into caller-owned staging. The adapter verifies the pinned account and persists cache rotation, then waits for the daemon to resume MCP before starting Graph I/O. It checks the expected file identity, parent, version and size before and after the read; a short transfer, changed version, cancellation or failed staging write yields no usable digest. This is not a fetch receipt or permission to publish the staged bytes. No production path calls the read, no files are published or moved, and no cloud writes or deletes are implemented. Synthetic Go race and native adapter tests cover the handoff and read; the live replacement proof was not retried.

Next build descriptor-anchored staging, fetch receipts for successful on-demand downloads, and the durable journal/catalog lifecycle, including cancellation and join on account changes. Admission must check kernel quota and home free space before staging. Then add verified reuse/copy, restartable polling, fail-on-conflict creates with durable read-back, separate copies for existing-file edits, and stop-keep/stop-remove. Quote and fitting children, contracts, bilingual Kortissa and Sana, agent guidance, and the desktop/phone acceptance tests remain outstanding. There is no experiment switch to try in this cut. Keep it hidden and keep replacement disabled until the separate two-writer proof on both services exists.

### 2026-12-15T17:35:20Z · @agent

Round 4 adds the private initial copy: a bounded inventory quote checks names, selected size, and peak local allocations against free space and (when required) the kernel quota for the same home mount. Before staging and again before publication it checks the selected snapshot against the quote. Each verified download goes into a private, descriptor-anchored tree. A locked journal records the binding, version and digest for every copied file before a single no-replace rename publishes the directory. A ready copy can resume against the same snapshot; a lost local publication reply can be recovered without overwriting subsequent edits, even when there is no space left. Incomplete staging is retained privately for recovery, not published or automatically reused. This is not a receipt for downloads made through the existing agent tool.

Synthetic integration/MSAL/MCP tests and Go race tests passed, including a changed version before publication, competing destination, unsafe staged entries, interrupted publication and quota error handling. The review found and the cut fixed an early space check that concealed an already-completed publication; the second-review routes did not return usable output. There is still no production caller, experiment switch, cloud write or cloud delete. No live check ran; the replacement gate remains open on both services.

Next add receipts at the successful on-demand fetch boundary and verified reuse; bind the copy to the catalog lifecycle, with cancellation and join on credential changes, boot resume, and chosen quota policy. Finish fitting-child choices, interrupted partial-copy recovery and delta polling; implement fail-on-conflict creates with durable read-back, separate local copies for edits, and stop-keep/stop-remove. Then add the default-off Kortissa experiment, contracts and generated bindings, agent guidance and bilingual Sana states. Browser acceptance and a real quota-exhaustion probe are still outstanding. Until activation exists, the thing to try is the synthetic initial-copy tests, not a settings switch.

### 2026-12-15T17:50:00Z · @agent

Round 5 makes the private initial copy restartable against the same confirmed snapshot. An interrupted or quota-failed transfer leaves no named partial file; retry reuses only staged files whose receipts match the copy, the entry and the bytes. A changed snapshot or binding is refused and the private stage is preserved. When a complete parent estimate exceeds home room, the same inventory can quote up to twelve fitting immediate subfolders, including their full recursive allocation. Selecting one still needs its own fresh confirmation. The cut remains hidden: no catalog job, browser route or experiment switch uses these primitives.

Try `go test -race ./internal/daemon/integrations -run MicrosoftPin` to see the quota-failure retry, receipt checks, and smaller-folder estimates. The integration and MCP race suites, synthetic native adapter, contracts, web fast checks, and existing integrations browser spec passed. The browser spec includes the current desktop/phone settings accessibility check; no Kortissa journeys exist in this cut. No systemd units changed, and no credentials or live Microsoft endpoints were used.

Remaining: catalog start, boot resume, credential-change cancellation/join, and explicit handling of invalidated private stages; server-resolved choices and installation quota policy; delta reconciliation, create-only uploads with durable read-back, separate copies for edits, and both stop modes; contracts, generated bindings, the default-off Kortissa switch and bilingual Sana states, agent guidance, and the on/off desktop and phone journeys. Verified on-demand fetch receipts and reuse, plus the real quota-exhaustion probe, also remain open. Existing cloud-file replacement stays disabled until the separate commit-time proof on both services.
