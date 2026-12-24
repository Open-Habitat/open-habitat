---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: in-progress
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-cloud
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-microsoft']
lane: site-rules
---

# Apply Google and Dropbox access limits without treating folder writes as read-only

## Description

Give Google and Dropbox the same per-account pause and reauthorization behavior as Microsoft. Dropbox limits differ by reach as well as by write access. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Expose google.max_level (full, read, off) and dropbox.max_level (full, read, app_folder, off), both default full. Full permits all registered modes; read excludes folder writes and app_folder excludes whole-account reads. Show alternatives explicitly.
- [ ] Intersect offers with registrations including folder-only setups. Check grants on connect completion and before tools and sync; pause incompatible accounts without a final pass. Keep credentials and isolated local roots, removal and allowed reauthorization.
- [ ] Test each mode transition, denied pending login, existing agent, re-enable and missing applications. Verify no cross-root sync, upload or implicit downgrade.
