---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: testing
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

- [x] A team declared in `site.json` admits its members with runtime admission off.
- [x] Browser administrators cannot admit others unless runtime admission is on.
- [x] Documented in `docs/operations.md`; validation rejects a malformed team key.

## Comments

### 2026-12-17T08:54:28Z · @agent

To test an operator-managed team, declare its stable GitHub organisation and team IDs in `identities.teams`, leave runtime admission off, and apply the site. Try an active member and a non-member, then check in Settings › Users and access that the declared team is visible without a Detach action. Existing admissions from other sources remain in effect. The provider requirements and the behaviour when removing a declaration are in `docs/operations.md`. Apply revokes the people it stops admitting, not people whose team admission had already ended at a prior sign-in. Ending those older sessions is separate work tracked in @session-admission-recheck.
