# Companion use-plane provisioning

The existing socket gate now creates the empty protected use directory and pins the numeric person UID from the committed binding. The companion checks that pin at service startup. The existing gateway-only status listener is the only listener; no adapter or provider credential is shipped. Withdrawal and removal stop both companion units before retiring the pin and directory. Foreign paths refuse cleanup and prevent reuse. Upgrade already stops both companion units before switching, and applies the release tmpfiles policy before restarting the broker.

## Checks and review

Focused `./internal/provision`, `./internal/secrets` and `./internal/host` checks passed. The rootless distinct-UID proof passed, including first account creation, collision refusal, interrupted publication and retirement. In disposable Linux with systemd as PID 1, the shipped companion templates and production executable verified unit identities, dependency ordering, socket ownership, ACLs, lazy activation and gateway-only status. Reconciliation preserved existing runtime entries on restart; real broker revocation removed the use paths and control listener and a subsequent activation was refused. The container used fixture storage/binding prerequisites and a synthetic committed binding, not a full-host cold reboot or end-to-end `host upgrade` rehearsal. Evidence: `/var/tmp/agent-keep/secret-egress-provision-use/`.

Independent critical review and findings assessment confirmed an interruption window in the initial publication sequence. The pin is now published atomically; activation and retirement recognize only the specific broker-owned intermediate paths. Container tests cover both retry paths. No confirmed open review findings.

## Decisions for later review

- Pass the non-secret UID through a root-only systemd environment file rather than adding a credential store or making NSS the authority. Systemd reads the file without granting the companion or person file access.
- Prepare the use directory in the existing socket gate, not a new unit. It stays empty and the service sandbox is not widened; enable a listener and its write access only with the first shipped adapter.
- Retire only a verified empty directory in this slice. Refuse unrecognized contents rather than assuming an inode is safe to remove or adopting an unexpected route.
