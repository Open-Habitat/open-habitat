Verdict: hold

**Neither Linux target has a 1.106.7 download.** At 23:02 UTC on December 16, 2026, the [stable package index](https://pkgs.tailscale.com/stable/?mode=json) reported `TarballsVersion: 1.106.6` for the [static binaries](https://pkgs.tailscale.com/stable/). Keep 1.106.5 unchanged in this issue. If the IPv4 fix is wanted now, assess the already reviewed 1.106.6 as the Linux release rather than treating the newer GitHub tag as its replacement.

## Installability and supply chain

Direct GETs for both candidate archives and their `.sha256` files returned HTTP 404. The baseline downloads matched `runtime/profiles/integrations/artifact-lock.json`. Sizes are compressed bytes, not whole profile sizes.

| Target | 1.106.5 bytes | 1.106.7 archive / checksum | 1.106.7 size |
| --- | ---: | --- | --- |
| linux-amd64 | 41,784,025 | [tgz](https://pkgs.tailscale.com/stable/tailscale_1.106.7_amd64.tgz) / [SHA-256](https://pkgs.tailscale.com/stable/tailscale_1.106.7_amd64.tgz.sha256) | unavailable |
| linux-arm64 | 38,445,820 | [tgz](https://pkgs.tailscale.com/stable/tailscale_1.106.7_arm64.tgz) / [SHA-256](https://pkgs.tailscale.com/stable/tailscale_1.106.7_arm64.tgz.sha256) | unavailable |

The [1.106.7 release](https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.7) was about 86 minutes old (published 21:35 UTC), latest stable on GitHub, not immutable and without uploaded assets. Same repository and release publisher as [1.106.5](https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.5); no handover evident. There is no candidate Linux binary to authenticate or inspect. Same-origin checksums would establish integrity, not independent build provenance.

The [changelog](https://tailscale.com/changelog) lists an Android startup fix for 1.106.7. The [diff from 1.106.6](https://github.com/tailscale/tailscale/compare/v1.106.6...v1.106.7) changes only `VERSION.txt`. The [full diff from 1.106.5](https://github.com/tailscale/tailscale/compare/v1.106.5...v1.106.7) removes a persistent MagicSock receive-error warning seen on IPv4-only networks, retaining logging and retry. No breaking CLI, LocalAPI, config or Go minimum change found. No new module: only `github.com/creack/pty` moves from v1.1.24 to v1.1.25-0.20260601142114-9246436fffe8. Its [ioctl changes](https://github.com/creack/pty/compare/v1.1.24...9246436fffe8) leave the [MIT licence](https://github.com/creack/pty/blob/9246436fffe8/LICENSE) intact. [Tailscale remains BSD-3-Clause](https://github.com/tailscale/tailscale/blob/v1.106.7/LICENSE). No source-level licence change found; the actual bundled module inventories cannot be confirmed for 1.106.7.

Each target currently takes two static Go ELF files from one archive. `scripts/integrations-runtime-build.py` extracts members, not an installer. No Tailscale source patch, install scripts, npm signatures or provenance, Node engines or native Node add-ons apply. Neither tool needs the Node 22.23.5 in the core and integrations artifact locks or a Go runtime installation.

## What a published Linux bump would require

- Follow `runtime/profiles/AGENTS.md`: verify both official archives, never substitute another version. Update both download names, URLs and SHA-256s in the integrations artifact lock and all four tool records (version, archive, member path and member SHA-256).
- For each tool run `python3 scripts/go-binary-notices.py generate --out NOTICE AMD64_BINARY ARM64_BINARY` into its `runtime/profiles/integrations/{tailscale,tailscaled}-THIRD-PARTY-NOTICES` file. Compare embedded modules and licences, especially the daemon's PTY dependency. No npm package-lock, browser lock, core or Rust crate/licence record change.
- Update both accepted versions in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, and the pins and version probes in `scripts/test-integrations-runtime.py`.
- Check target selection with `python3 scripts/test-profile-runtime-build.py`, closure with `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'`, and connection flow with `go test ./internal/daemon -run TestOwnMachines`. Run `./scripts/test-tailscale-uids.sh` for cross-UID LocalAPI denial and locked shields, not live peer connectivity.
- Per `TESTING.md` and `docs/operations.md` (Build and verify runtime archives), run `./scripts/build-profile-runtime.sh integrations NEW_OUTPUT` on each native architecture, then `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` for versions, notices and file integrity. Generate `runtime-release manifest` with matching core and rebuilt integrations descriptors for each platform to check architecture and closure. These checks are prospective; missing downloads prevent candidate builds.

## Product impact and capabilities

Own Machines (`internal/gateway/own_machines_linux.go`, `internal/daemon/own_machines_linux.go`) handles login, peer status and outbound OpenSSH via `tailscale --socket=… nc` on a per-user userspace node. It does not depend on the removed warning and disables the Tailscale SSH server, so the PTY change does not require terminal changes. Disconnect and removal include this provider (`internal/daemon/disconnect_all_linux.go`, `internal/gateway/removal_linux.go`).

No new Linux capability to propose. The IPv4 warning fix needs no UI or protocol work. The [changelog](https://tailscale.com/changelog) places peer `LastProtocol` reporting in the current 1.106.5 pin, not this update.
