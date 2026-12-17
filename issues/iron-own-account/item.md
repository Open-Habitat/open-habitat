---
created: 2026-12-17
updated: 2026-12-17
type: improvement
reporter: jari
status: testing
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

- [x] iron runs as its own account; the gateway state directory is not readable by it.
- [x] Unit hardening (`RestrictAddressFamilies` without `AF_UNIX`, paths) reviewed and tested; `scripts/verify-release.sh` unit checks pass (the packaged-archive run needs a release build).
- [x] Upgrade from the previous release migrates cleanly (`host apply`/`host upgrade` create the account and move the state; unit-tested, not yet run on a live installation).
- [x] Mismatched CONNECT/Host cases covered by tests (the pinned iron answers 400 and dials nothing).

## Notes

- Design: iron has account and group `open-habitat-iron` and state directory
  `/var/lib/open-habitat-iron` (systemd `StateDirectoryMode=02770`). The
  gateway is a member of that group and files keys, tokens and copies of its
  site key records there (`Store.Apply` mirrors them; iron cannot read the
  gateway's state). Iron's unit has `RestrictSUIDSGID`, so it makes no
  directory and sets no mode of one; the gateway makes the subdirectories.
- The gateway unit is ordered after iron so the state directory exists when its
  `ReadWritePaths` are bound.
- Installations whose units are managed outside the product need the account, the group membership and
  the state move that `host apply`/`host upgrade` do for product-managed ones.
