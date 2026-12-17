---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: sign-in-rate-limit
---

# Sign-in rate limiting shares one bucket behind a proxy and can be filled from one IPv6 /64

_Source: review_

## Description

Sign-in rate limiting (`internal/gateway/auth.go`, the per-client limiter) is keyed on the TCP peer address, and its table is capped at 4096 entries, beyond which requests get 503.

- Behind a tunnel or reverse proxy (Cloudflare Tunnel, a TLS-terminating proxy) every client has the same peer address, so all people share one bucket: one person's failed attempts slow everyone down.
- Over IPv6 a single client controls a whole /64 and can fill the table with distinct addresses, after which sign-in answers 503 for everybody.

## Proposed change

- An operator setting names the trusted proxy (address or CIDR list) and which header carries the client address (`X-Forwarded-For` rightmost untrusted hop, `CF-Connecting-IP`, or `Forwarded`). The header is used only when the TCP peer is a trusted proxy; otherwise the peer address is the key, as now.
- IPv6 clients are keyed by their /64; IPv4 by the address.
- When the table is full, evict the oldest idle entries before refusing, so a flood does not lock everyone out.
- Document the setting in `docs/operations.md` next to the ingress options.

## Acceptance Criteria

- [x] With no trusted proxy configured, behaviour is unchanged for IPv4 peers.
- [x] Behind a configured trusted proxy, two clients with different forwarded addresses have separate buckets; a forged header from an untrusted peer is ignored.
- [x] Addresses within one IPv6 /64 share a bucket.
- [x] Filling the table from one /64 cannot make sign-in fail for a client from another network.
- [x] Operations guide documents the setting.

## Comments

### 2026-12-17T08:08:22Z · @agent

**Implementation.** `gateway.sign_in_client_ip` selects one forwarding header and an explicit proxy IP/CIDR allowlist. The gateway only reads the selected header for a trusted TCP peer, and falls back to the peer when it cannot resolve a client. The common sign-in limiter keeps one bucket per IPv4 address or IPv6 /64. At the 4,096-bucket limit it evicts the oldest fully refilled bucket; it never resets a partially spent budget to make space. The setting affects throttling only and is optional for both GitHub and local passkey sign-in. The operations guide explains how to keep the ingress path exclusive to the trusted proxies.

**Checks.** With `umask 077`, `scripts/test-focused.sh --area go --go-package` passed for `./internal/clientip`, `./internal/gateway`, and `./internal/host`. Regression tests cover trusted and untrusted peers, header parsing and fallback, IPv4 and IPv6 budget isolation, full-table eviction, setup refund after a bucket is replaced, and `site.json` validation and publication. `python3 scripts/validate-project-view.py` and `git diff --check` passed. An earlier repository-wide Go run was stopped while the daemon package was still running; no repository-wide pass is claimed. Live ingress validation was not part of these automated checks.
