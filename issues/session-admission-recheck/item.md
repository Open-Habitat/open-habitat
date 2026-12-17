---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: testing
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

- [x] After the broker records a definitive loss of admission (including removal of the last admitting team from Habitat), existing browser sessions and their relays end on the next sweep without another sign-in.
- [ ] A person removed from a team at GitHub loses their sessions within one recheck interval without signing in. GitHub OAuth sign-in does not currently have a background team roster source.
- [x] An unavailable admission source is logged and preserves affected sessions. An unconfirmed GitHub observation still refuses new team-only sign-ins, but does not by itself end existing sessions.
- [x] Idle and absolute lifetimes are bounded site settings; the defaults remain 90 and 365 days. Settings affect new sessions; a device link cannot extend the original absolute lifetime.
- [x] The broker check is independent of the sign-in provider. An external adapter needs a non-interactive check by stable subject and must distinguish confirmed absence from unavailable evidence.

## Notes

The gateway rechecks the broker at startup and daily, without provisioning or
stopping native work. GitHub membership itself is still observed at sign-in;
the gateway reports that a background source is unsupported and retains no
user token for this purpose.

**Open maintainer decision:** authorize a separate, optional site credential
for GitHub team roster reads. Prefer a GitHub App installed only in the
organizations supplying admission, with read-only organization Members
permission. The gateway would use short-lived installation tokens to read the
pinned teams and match stable numeric subject IDs. Only a complete,
authoritative roster may establish absence; a hidden team, insufficient scope,
partial result, rate limit or outage must not. This adds an organization-wide
membership-reading credential, operator setup, key rotation and an availability
dependency to the gateway. It adds no broker network access and should never
reuse a person's sign-in or native `gh` token. No credential was added here.
