Verdict: safe-to-bump

## Installability and provenance

The [changelog](https://tailscale.com/changelog) dates the IPv4-only MagicSock fix to December 14. The [release record](https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.6) says December 15, 2026 at 04:29 UTC: about an hour old at review, latest stable, with little field history. Same repository and release publisher as [1.106.5](https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.5); no indication of a maintainer handover.

The [three-commit diff](https://github.com/tailscale/tailscale/compare/v1.106.5...v1.106.6) removes the persistent receive-error health warning, not just its IPv4 trigger. Read errors still log and retry. No breaking change to the CLI, LocalAPI or locked configuration used here. The other changes are version/build metadata and a [PTY dependency update](https://github.com/tailscale/tailscale/pull/23195).

Compared `go version -m` on all four candidate binaries with the two checked-in `runtime/profiles/integrations/*tailscale*-THIRD-PARTY-NOTICES` inventories. Go stays at 1.27.4. Beyond the main module, only `tailscaled` changes: `github.com/creack/pty` moves from v1.1.24 to v1.1.25-0.20260601142114-9246436fffe8. Its [diff](https://github.com/creack/pty/compare/v1.1.24...9246436fffe8) changes ioctl pointer handling and defaults to nonblocking access, not its MIT licence. No added modules or licence changes found; Tailscale remains BSD-3-Clause. Embedded sums matched the Go checksum database for [Tailscale](https://sum.golang.org/lookup/tailscale.com@v1.106.6) and [pty](https://sum.golang.org/lookup/github.com/creack/pty@v1.1.25-0.20260601142114-9246436fffe8).

Measured [stable downloads](https://pkgs.tailscale.com/stable/) in bytes. Old archives matched the repository lock; new ones matched the linked upstream `.sha256` files. One tarball per target contains both static Linux ELF executables. The remaining systemd files are not installed.

| Target | Download 1.106.5 → 1.106.6 | New CLI | New daemon |
| --- | ---: | ---: | ---: |
| [linux-amd64](https://pkgs.tailscale.com/stable/tailscale_1.106.6_amd64.tgz.sha256) | 41,784,025 → 41,797,316 | 34,505,845 | 44,576,415 |
| [linux-arm64](https://pkgs.tailscale.com/stable/tailscale_1.106.6_arm64.tgz.sha256) | 38,445,820 → 38,461,748 | 32,078,973 | 41,572,419 |

SHA-256 measured on each download and its regular-file members:

```text
amd64 tgz        c5913f5e0ffe507759df6bdc318c6668b808dd798dd48ccdb085403c3b702eb7
amd64 tailscale  874b57e573419c8500963bdb58e8e32b4da6bceb5495b1bd1e2bc05ee33d5db5
amd64 tailscaled a1c0b6a83d5647bffb94b02f9a2532f19f82f7df47e728ba5242fb134efd21a5
arm64 tgz        76acc25127c51ea02241030e996e986144d8b9e1097140bba84bd37853ed0c28
arm64 tailscale  d260234fea46a964294aa893207d5b1ad8c38e04f5a025a70487ffc3ad53967b
arm64 tailscaled f0e9465e0ecf2fdc7a2761de795f2038f71c713042f070fc2051dde86f562174
```

These are same-origin checksums, not independent binary provenance. GitHub lists no release assets and does not mark the release immutable. No binary attestation was verified. npm signatures, npm provenance, engines, native Node add-ons and install scripts do not apply. Neither executable needs Go or the Node 22.23.5 pinned in the core and integrations artifact locks at run time.

## Bump and proof

- In `runtime/profiles/integrations/artifact-lock.json`, update both download filenames, URLs and hashes, then all four tool versions, archive names, member paths and member hashes. `scripts/integrations-runtime-build.py` extracts verified bytes without a Tailscale source patch. No npm package-lock, browser lock, Rust crate/licence record or core pin change.
- Separately for `tailscale` and `tailscaled`, run `python3 scripts/go-binary-notices.py generate --out NOTICE AMD64_BINARY ARM64_BINARY` with the corresponding `<tool>-THIRD-PARTY-NOTICES` path. Review both regenerated notices, especially the daemon's PTY entry.
- Raise both accepted versions in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, and the pin map and version probes in `scripts/test-integrations-runtime.py`.
- Follow `TESTING.md` and `docs/operations.md` (Build and verify runtime archives): run `python3 scripts/test-profile-runtime-build.py`, `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'` and `./scripts/test-focused.sh --area go --go-package ./internal/daemon` for lock selection, closure and Own Machines behavior. On each native target run `./scripts/build-profile-runtime.sh integrations NEW_OUTPUT`, `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` and `runtime-release manifest` with the new integrations and matching core descriptors to verify versions, notices, file records, architecture and closure.
- Run `./scripts/test-tailscale-uids.sh` with the new lock for real LocalAPI isolation and locked shields under separate UIDs. It does not test a live peer or the IPv4-only warning. These are checks for the bump; this assessment inspected artifacts without installing or running them.

## Product impact and new capabilities

Own Machines (`internal/gateway/own_machines_linux.go`, `internal/daemon/own_machines_linux.go`) starts a per-user userspace node, handles login, reads status, peers and preferences, and routes ordinary OpenSSH through `tailscale --socket=… nc`. It does not consume the removed health warning or enable the Tailscale SSH server (`RunSSHServer: false`). The PTY change therefore does not require changing Habitat's SSH or terminal handling. Disconnect and removal also use this node (`internal/daemon/disconnect_all_linux.go`, `internal/gateway/removal_linux.go`).

No new capability to propose. The warning fix arrives with the binaries; the `LastProtocol` status field in the changelog already shipped in 1.106.5.
