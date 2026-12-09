---
created: 2026-12-04
updated: 2026-12-09
type: bug
reporter: conductor
status: wontfix
priority: normal
provenance: agent
closed: 2026-12-09
---

# Removing the site AI key can race a give and leave a copy behind

## Description

## Description

Found during `local-sign-in` slice 2 review (4.12.2026), pre-existing, no observed occurrence: removing the site AI key does not take the key-operations lock, so a removal that lands during any give's daemon call (administrator give, GitHub first login, local first login) leaves that person's copy behind while the record says it is removed.

## Quick Test

A removal racing a give either waits for it and removes the new copy, or the give is refused; no person keeps a copy of a removed site key.

## Decisions

### 2026-12-09T20:39:34Z · @jari

(via conductor) Jari 9.12.: won't fix unless a fix also simplifies the code.
