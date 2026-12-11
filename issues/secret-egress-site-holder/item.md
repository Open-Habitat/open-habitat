---
created: 2026-12-10
updated: 2026-12-11
type: task
status: obsolete
priority: normal
provenance: conductor
source_ref: taskfleet:01m9gg3wr1k97hy8cwe1dm87zc/first-slice:secret-egress-site-holder
originating_run: 01m9gg3wr1k97hy8cwe1dm87zc
originating_run_kind: spinoff
blocked_by: ['@secret-egress-static-key']
lane: secret-egress
lane_seq: 6
closed: 2026-12-11
closed_by: jari
---

# Add a direct site holder for a shared credential

## Description

## Problem
When an installation first needs a shared credential, storing it in a personal companion gives the wrong owner and obscures the actual caller UID.

## Done criteria
- With a real shared-credential requirement, provision one separate holder per identical membership set. Only administrator-approved active bindings may use it, directly from the person's front; never proxy through personal companions or store personal credentials there.
- Add server Settings and trusted admin CLI write-only controls plus operator install/upgrade and withdrawal instructions. Fence active streams and remove stale UID grants before reuse; see [ADR 0042](../../docs/decisions/adr-0042-secret-egress-first-slice.md).

## Focused checks
Run focused host/provision, gateway and holder tests and server Settings specs. In a bounded distinct-UID lab prove allowed use, denied non-member use and administration, disjoint memberships, revocation with an active stream and UID reuse. No person can read the key or private CA.

## Resolution

### 2026-12-11T08:45:01Z · @jari

Superseded by ADR 0044 (11.12.): a site-wide key is one iron key file reached by every admitted person's token; no separate holder.
