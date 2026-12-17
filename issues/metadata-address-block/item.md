---
created: 2026-12-17
updated: 2026-12-17
type: improvement
reporter: jari
status: open
priority: high
preparation: ready
lane: metadata-address-block
---

# Block the cloud metadata address for people's processes

_Source: review_

## Description

Processes run by a person (their agent, Taskfleet workers, the terminal, the server browser, the editor) can reach the cloud provider's instance metadata service. On a cloud server that address can hand out the machine's instance credentials, which belong to the operator, not to the people using the server.

## Proposed change

The broker writes, for every admitted person, a drop-in for their `user-<uid>.slice` at the same time as the existing daemon slice drop-in (`internal/provision/slice_linux.go`):

```
[Slice]
IPAddressDeny=169.254.169.254/32 fd00:ec2::254/128 fd20:ce::254/128
```

Details to get right:
- DNS on clouds that answer DNS at the metadata address (e.g. GCP): people's processes must resolve through the host's systemd-resolved stub (127.0.0.53), so resolved queries upstream from outside the slice. Verify on the supported images and in rootless containers. No `IPAddressAllow` exception for the metadata address.
- `host check` must not trust configuration alone (systemd's BPF firewall is best-effort): report installed, loaded, verified effective, and unsupported as distinct states.
- An `IPAddressAllow` in a parent slice or in `user@<uid>.service` overrides the deny (allow wins); check for it.
- Do not apply the daemon drop-in directory's exclusivity rule to `user-<uid>.slice.d`; administrator files there stay.
- Lifecycle: crash recovery checks both drop-ins; removal deletes the slice drop-in and reloads before the UID can be reused; `--keep-account` withdrawal keeps the block.
- The server browser's `read_page`: find where the fetch runs; if it runs in a shared helper outside the person's slice, that helper needs the same block.
- Documentation: system cron and at run outside the person's slice (known limitation); operators should not give the machine a cloud role that people must not use.

## Acceptance Criteria

- [ ] Drop-in written, reloaded and removed with the person's lifecycle; crash recovery restores it.
- [ ] Tests: daemon, user manager and session scope; IPv4 and IPv6; an already running service after reload.
- [ ] Regression test that iron's default deny covers all three metadata addresses (the current test passes with IPv4 alone).
- [ ] `host check` distinguishes installed / loaded / verified / unsupported, and detects an overriding `IPAddressAllow`.
- [ ] DNS works on supported images including a GCP-style setup.
- [ ] `read_page` path covered.
- [ ] Docs updated (limits: system cron/at; no cloud role for the machine).
