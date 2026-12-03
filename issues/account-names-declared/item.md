---
created: 2026-12-03
updated: 2026-12-03
type: feature
status: testing
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: unix-name-collision
lane_seq: 2
blocked_by: ['@first-sign-in-unix-name-collision']
preparation: ready
---

# Operator-declared Unix account names for identities (site.json identities.account_names)

## Description

## Description

Second part of `first-sign-in-unix-name-collision` (read its `result.md`,
option (b)). ADR 0004 accepted an operator-chosen alternate Unix name for an
identity, and the broker still supports and tests it, but since host apply
took over admission there is no way to declare it (and the installation
state rejects the field).

Restore it as the supported way forward: `site.json`
`identities.account_names` (identity -> Unix name), validated and published
by host apply to the broker's alternate, never adopting or reusing an
existing account. The guided install should prevent the most common case
(the installer's own SSH account) before it happens. After this, the
person-facing text and the operations guide from part (a) point at
`identities.account_names`.

## Decisions

Maintainer 3.12.2026: approved as the investigation recommends, after (a).
