---
created: 2026-12-17
updated: 2026-12-23
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-mail
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-ai']
lane: site-rules
---

# Pause Habitat mail, calendar and contacts accounts without removing credentials

## Description

IMAP/SMTP, CalDAV and CardDAV are offered as soon as the runtime exists. Give the administrator one mail_accounts switch (default on), including iCloud app-password accounts. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Gate setup, test and completion, managed tool invocations, sync and generated account guidance. Finish in-flight calls; next mediated call reports capability_off. Do not claim to block native programs invoked directly.
- [ ] Retain passwords, accounts and local data; expose paused state and removal. Test all three protocols, mixed enabled providers, an existing agent, daemon restart and re-enable with no duplicate account or new sign-in.
