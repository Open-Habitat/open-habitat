---
created: 2026-12-17
updated: 2026-12-17
type: bug
reporter: jari
status: open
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

- [ ] With no trusted proxy configured, behaviour is unchanged for IPv4 peers.
- [ ] Behind a configured trusted proxy, two clients with different forwarded addresses have separate buckets; a forged header from an untrusted peer is ignored.
- [ ] Addresses within one IPv6 /64 share a bucket.
- [ ] Filling the table from one /64 cannot make sign-in fail for a client from another network.
- [ ] Operations guide documents the setting.
