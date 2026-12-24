---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-microsoft
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-mail']
lane: site-rules
---

# Offer Microsoft 365 at permitted registered levels even without a Full application

## Description

A read-only installation should not need a Full application. Implement microsoft.max_level as full (default), nosend, drafts, read or off against the current per-level applications, not the proposed single-app design. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Intersect the ceiling with usable tenant-specific or allowed multi-tenant registrations and actual grants. Test read-only registration, gaps, no eligible app and both tenant paths. Do not confuse shared registrations with mailbox access or widen tenant eligibility.
- [ ] Check login completion and subsequent managed calls, including a running agent. Pause incompatible accounts and folder sync without an upload pass; retain tokens and files. Offer explicit sign-in at allowed levels, never relabel an existing grant.
- [ ] Test lowering, off, removal and restoration; show the complete ladder and explain how leaving higher apps unregistered differs from a Habitat-only ceiling. Update operator registration checks and guide.
