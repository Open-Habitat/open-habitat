---
created: 2026-12-17
updated: 2026-12-17
type: improvement
reporter: jari
status: testing
priority: high
preparation: ready
lane: metadata-address-block
---

# Block cloud metadata from bound users’ systemd slices

_Source: review_

## Description

Cloud metadata services may expose instance credentials that belong to the operator. Restrict connections from the systemd user slices of bound people, including the daemon and the workloads it launches. This is not a boundary around all processes running as an account. System cron, `at`, and services, proxies or sockets outside the slice are not covered. Do not attach a cloud role whose credentials people must not use.

## Acceptance Criteria

- [x] The broker writes the three-address policy alongside daemon placement, reconciles both after interrupted reload, preserves administrator drop-ins, and reloads after removing the policy before releasing the UID. `--keep-account` leaves the policy in place.
- [x] On real systemd, daemon, user manager and system-managed session scopes block IPv4 and both IPv6 endpoints; running workloads and connections are covered after reload.
- [x] The pinned iron default denies all three metadata addresses, with a working synthetic control for each.
- [x] `host check` distinguishes policy on disk and in PID 1 from BPF attachment, detects overlapping allows, and distinguishes unsupported from unverified. It does not claim packet-level verification; the disposable VM test supplies that evidence.
- [x] On supported Ubuntu, the host DNS stub retains DNS access when the upstream resolver is at the blocked IP, including from a rootless container configured to use a reachable host stub.
- [x] The pinned `read_page` network helper runs under the person's protected slice, rather than a shared fetch service, and is covered by the VM traffic test.
- [x] Operators are told about out-of-slice workloads and not to give the machine a cloud role that people must not use.
