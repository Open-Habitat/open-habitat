---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
priority: normal
preparation: ready
lane: session-admission-recheck
---

# Recheck admission for active sessions; session lifetimes as site settings

_Source: review_

## Description

A browser session lasts up to 90 days idle and 365 days in total (`internal/gateway/session_store.go`, constants). Whether the person still belongs to the admitted team is checked only when they sign in, so someone who leaves the team keeps working sessions until they expire. Neither lifetime can be changed per site.

## Proposed change

- The gateway rechecks admission for active sessions periodically (for example daily, through the broker) and ends sessions of people who are no longer admitted. The check must not be tied to GitHub: sign-in is moving to other providers (`oidc-sign-in`, `local-sign-in`), so it goes through whatever admission source the site uses, and a provider that cannot be rechecked says so explicitly.
- A site setting sets the idle and absolute session lifetimes, with today's values as defaults and sane bounds.
- Document both in `docs/operations.md`.

## Acceptance Criteria

- [ ] A person removed from the admitted team loses their sessions within one recheck interval, without signing in.
- [ ] A recheck that cannot reach the admission source does not sign everyone out, and is logged.
- [ ] Idle and absolute lifetimes are site settings with bounds; defaults unchanged.
- [ ] Not GitHub-specific.
