---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
priority: normal
preparation: ready
lane: site-team-admission
---

# Declare the admitted team in site.json without runtime admission

_Source: review_

## Description

Admitting a team (for example a GitHub team) requires `runtime_admission` (`internal/provision/admission_runtime_linux.go`), which at the same time lets every administrator in the browser admit anyone. `site.json` has no key for a team, so a site that wants "everyone in this team, and nobody else" has to open runtime admission to get it.

## Proposed change

Declare the admitted team in `site.json`, so it works without runtime admission. Runtime admission stays an independent choice. Keep the shape provider-neutral where that is cheap, since sign-in is moving beyond GitHub.

## Acceptance Criteria

- [ ] A team declared in `site.json` admits its members with runtime admission off.
- [ ] Browser administrators cannot admit others unless runtime admission is on.
- [ ] Documented in `docs/operations.md`; validation rejects a malformed team key.
