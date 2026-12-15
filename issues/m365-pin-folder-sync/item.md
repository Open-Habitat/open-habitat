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

Wait for Jari’s approval of [ADR 0048](../../docs/decisions/adr-0048-microsoft-folder-pinning.md) before implementation. This follows `m365-pin-folders`. Use [Kortissa, direction 1](../../design-system/prototypes/rounds/2026-12-15-kiinnitys-asetuksissa-ap9tpt/NOTES.md) and its add and stop dialogs, not a new sign-in step.

- Prove conditional writes at commit on both services before enabling replacements. Implement the approved same-UID adapter and catalog lifecycle, fetch receipts and crash-safe reconciliation for one folder per connection. Never sync a legacy root twice.
- Show size, reuse, destination and home room before confirmation. Offer fitting subfolders. Move verified downloads without refetching; let the person keep edits separate or push against the reviewed cloud version.
- Show copying, pending work, truthful two-way status and Sana recovery actions. Stop only after pending writes are verified, then keep or remove the local copy as chosen. Never delete in Microsoft.
- Deliver schema and generated bindings, the service-row UI and agent guidance. Run the ADR’s first-cut test plan, including concurrent edits, offline restart, quota failure and both stop outcomes. If commit-time protection fails, bring the evidence back before shipping.

## Decisions

### 2026-12-15T16:22:59Z · @jari

15.12.2026 (via conductor): ADR 0048 approved. Implement in the ADR's order. The two-writer conditional-write proof may run in disposable folders on VensumTest (Tero's approved test site for write and edit tests); nothing outside a disposable test folder is touched. If commit-time protection cannot be shown, bring the evidence back before enabling replacement.
