---
created: 2026-12-17
updated: 2026-12-23
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-settings
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-admin']
lane: site-rules
---

# Put Säännöt in production Settings with full choices grouped by actor

## Description

Implement direction 2 of design-system/prototypes/rounds/2026-12-17-saannot-2-yqhcrj in AccountSettings. Administrators need one place to distinguish policy from installation and personal preferences. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Add a real searchable admin route after Käyttäjät ja pääsy, with browser navigation and phone back. Group people, agents, sharing and server provisions in that order. No prototype portal, mock fetch or runtime list patch.
- [ ] Render available rows from the API: Kaikilla, source, lock, native-shell caveat, switches, full inline Segmented options with off last, and chips for sets. Link key, storage and live-limit summaries to their existing pages. Never offer an unenforced edit.
- [ ] Preview narrowing inline with consequences and aggregate or unknown impact; cancel without mutation, save one row and reload on conflict. Test keyboard, narrow wrapping, Finnish/English, themes, non-admin exclusion, errors and Explain cards with synthetic data.
