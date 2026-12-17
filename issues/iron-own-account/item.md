---
created: 2026-12-17
updated: 2026-12-17
type: improvement
reporter: jari
status: open
priority: normal
preparation: ready
lane: iron-own-account
---

# Run iron-proxy under its own account

_Source: review_

## Description

`systemd/open-habitat-iron.service` runs iron-proxy as the gateway's account (`open-habitat-gateway`) with the gateway's state directory, and allows `AF_UNIX`. iron-proxy is a pinned third-party component; running it with the gateway's identity gives it more reach than it needs and blurs the separate authorities described in the README.

## Proposed change

- Run iron under its own system account with its own state directory, no access to the gateway's state or sockets, and no `AF_UNIX` unless a concrete need remains.
- Extend `internal/ironproxy/real_linux_test.go` so host matching is tested also for requests where the CONNECT target and the inner Host differ.
- The install and upgrade path creates the new account and moves existing state.

## Acceptance Criteria

- [ ] iron runs as its own account; the gateway state directory is not readable by it.
- [ ] Unit hardening (`RestrictAddressFamilies`, paths) reviewed and tested; `scripts/verify-release.sh` passes.
- [ ] Upgrade from the previous release migrates cleanly.
- [ ] Mismatched CONNECT/Host cases covered by tests.
