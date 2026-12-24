---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-sharing
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
lane: site-rules
blocked_by: ['@site-rules-settings']
---

# Pause public links and restrict shared conversations at the gateway

## Description

Changing a sharing button cannot pause an already distributed URL or an open guest session. Apply public_links and shared_conversations on every relevant gateway path. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Honor view prerequisites and views.link_max_days locks. Default off; support 1–365 days. Check publish/renew and anonymous entry and content GET/HEAD for views and offers. Bound access by original expiry and current cap from publication start (creation bound for old records). Never reset a clock on re-enable.
- [ ] Preserve frozen data and addresses. Test expired, withdrawn, unpublished and revoked cases stay unavailable, including stale content tokens. Keep management and unpublishing possible.
- [ ] For configured multiplayer enforce full (default), talk (conversation only) or off on invite, join and every guest action, closing disallowed streams. Retain membership and history without bypassing admission or opt-ins. Test active guests and owner-only access while paused.

## Comments

### 2026-12-23T23:23:07Z · @conductor

Taken before the Microsoft, cloud and browser rules: the order in the lane was only sequencing, and pausing public links is what administrators ask for first.

## Decisions

### 2026-12-24T02:59:40Z · @jari

(via conductor) Jari 24.12.2026: every public link whose time limit has run out closes at once, whichever way the limit was set. This reverses the exception for a maximum declared in site.json.
