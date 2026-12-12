Verdict: safe-to-bump

# Tailscale 1.104.7 → 1.106.5

Assessed 2026-12-12. This is a mechanical **integrations runtime** update, not an npm update or a new networking feature. No adaptation of Open Habitat's existing LocalAPI/SSH contract was identified. The bump must still pass the native isolation and archive checks below; this research is not installation qualification.

## 1. Installability and upstream changes

### Release and compatibility

GitHub's release API identifies v1.106.5 as the latest non-prerelease, published **2026-12-11 23:34:34 UTC**: less than two calendar days old at assessment. The stable package index offers both required Linux tarballs. No replacement release or withdrawal was observed. The release page delegates its notes to the upstream changelog. [U1–U3]

The 1.106 series adds hybrid post-quantum WireGuard handshakes, Linux multi-peer throughput improvements, Azure workload-identity token discovery and configurable authentication-exchange attempts. Status gains `Protocol` and `LastProtocol` fields. Version 1.106.5 fixes a connector Tailnet Lock enforcement problem. These are upstream capabilities/fixes, not a reason to enable connectors or change Habitat's authentication. [U2]

The source comparison includes restrictive Serve changes: filesystem/Unix-socket serving requires root rather than treating an operator with a sudo rule as an administrator; PROXY-protocol support is removed from affected serving paths. Neither is used by Habitat's outbound-only personal node. Container/Kubernetes changes do not affect the static tarballs. Habitat reads selected status fields with ordinary `json.Unmarshal`, so new status fields are additive. Its `status`, `prefs`, `login-interactive`, `logout` and `tailscale --socket=… nc` use remains supported. The source review covered these boundaries, the config schema and dependency changes, not a line-by-line audit of every upstream modification. [U4; `internal/daemon/own_machines_linux.go`]

The GitHub compare response reports 416 commits but caps its file listing at 300; this assessment also downloaded **both complete tagged source archives** and compared their trees, rather than treating that capped listing as complete. The histories diverge, so a commit list alone is not the final-tree delta. [U4]

### Engines, platform and downloads

These are statically linked Go executables, not native Node addons. Both old and new tagged `go.mod` files require **Go 1.27.4**; candidate binary build information reports Go 1.27.4. No recipient Go installation is needed. The checkout's core Node pin is **22.23.5**; it need not change. Upstream's web-client development move to Node 26 does not impose that engine on these prebuilt Go binaries. No npm installation hooks run for Tailscale: the profile builder copies locked archive members, not the upstream systemd units or an install script. [U4–U5; `runtime/core/artifact-lock.json`, `scripts/integrations-runtime-build.py`]

Downloaded all four old/new target archives, checked SHA-256 against the official `.sha256` endpoints, inspected ELF architecture/static linkage and read embedded Go module records. Sizes below are bytes, not installed filesystem allocation. [U3, U5]

| Target | 1.104.7 archive | 1.106.5 archive | Increase | New CLI / daemon bytes |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 41,386,551 | 41,784,025 | 397,474 | 34,507,181 / 44,574,576 |
| linux-arm64 | 38,069,792 | 38,445,820 | 376,028 | 32,079,429 / 41,572,052 |

Candidate archive SHA-256:

```text
amd64 260dac5f494b7cac5f15afcf52231295e225d7d4200d3cee5af8ba53bc6ccf60
arm64 1b73d75f98f3cbc86783b6a8354e1c1935946b025703311cf3dee2ba473b0c14
```

Candidate extracted member SHA-256:

```text
amd64 tailscale  0d56f6e3fea784d8a85643ad638224f397206e6aa1993e4ad17440714709446d
amd64 tailscaled 5cd80d166bce922da0acc8fcb9b5cd4729266cffe5da29fa21ea3bdfc313ee75
arm64 tailscale  7fcd46e84d1740b4226b261e1662b6dc511c75e7f270cff5eb8077df79522834
arm64 tailscaled d2f50bb6fcb8cc2cfa74bbae3413babb16c88d0e5d2af7412d60e4afa6a0ddaa
```

### Licences and supply chain

The tagged root **BSD-3-Clause LICENSE and PATENTS are byte-identical**. Generated candidate notices into disposable scratch using `scripts/go-binary-notices.py`, supplying both architectures for each executable. Both generations succeeded: the per-tool module graphs match across targets, and all dependency source downloads matched the Go checksum database. Comparing licence sections against the checked-in notices, with only version labels normalized, found **no changed retained licence text** and no added licence section. The daemon drops the gonotify licence with its removed module. This is stronger evidence than assuming the root licence covers all bundled code. [U4–U6; `scripts/go-binary-notices.py`, existing integrations notices]

The CLI keeps 61 embedded dependency modules; the daemon goes from 71 to 70, removing `github.com/illarion/gonotify/v3`. Neither gains a new embedded module path. Existing AWS SDK, compression, Go x/*, WireGuard and gVisor dependencies advance. The broader source module graph adds go-jose/v4 and a Tailscale build-tool module, but these do not appear in the shipped CLI/daemon dependency records. The prebuilt web-client module version remains unchanged. [U4–U6]

Npm registry signatures, npm maintainers and npm provenance attestations are **not applicable** to this distribution. Relevant authorities remain `tailscale/tailscale`, `pkgs.tailscale.com` and the Go proxy/checksum database; no repository redirect or new artifact publisher was observed. GitHub lists no release assets, so its release API does not provide tarball asset digests/attestations. The annotated tag is SSH-signed, but GitHub reports `verified: false, reason: unknown_key`; this research did **not** independently establish signer trust. The binary's reported `051131ddb…` source identifier is the annotated tag object's ID, which resolves to commit `9427c4b5…`, not an unexplained mismatching commit. [U1, U3, U7]

Checksums fetched from the same package server establish consistency, not independent provenance or reproducibility. No independently verified binary build attestation is claimed. Release age is short, but no concrete regression or supply-chain anomaly requiring a hold was identified within this review. [U1, U3, U7]

## 2. Mechanical bump and proof required

Change together:

1. `runtime/profiles/integrations/artifact-lock.json`: both archive URLs/names/digests and all four tool records (version, archive member prefix and member SHA-256). Keep each tool on the same release across targets.
2. Regenerate `runtime/profiles/integrations/tailscale-THIRD-PARTY-NOTICES` and `tailscaled-THIRD-PARTY-NOTICES` from **both target binaries** with `scripts/go-binary-notices.py generate --out … <amd64-binary> <arm64-binary>`.
3. Update both expected versions in `internal/host/integrations_linux.go`, the corresponding fixtures in `internal/host/integrations_linux_test.go`, and both pin/version-command tables in `scripts/test-integrations-runtime.py`. The acceptance constants are here, not `CoreAgentTools`.
4. Rebuild integrations for each architecture; regenerate `artifact.json` component/file inventories and the release manifest/digests through the normal builders. Old integrations archives cannot be reused. Unchanged core bytes can be reused only through the supported closure verifier/cache mechanism.

**Notice-generation prerequisite:** an initial attempt with Go 1.27.1 failed because the upstream module requires 1.27.4. Repeating with a checksum-verified disposable Go 1.27.4 toolchain succeeded. Supply it with `GO=<toolchain>/bin/go`; do not change the host installation or product's Go pin merely to generate notices. This requirement also exists in the old upstream tag and is not a new runtime dependency.

No Tailscale source patch is carried. No change is needed to npm `package.json`/`package-lock.json`, the browser lock, Ubuntu requirements, Rust/Cargo licence records, core Node or the product's own `go.mod`/`go.sum`. The unrelated Microsoft scopes patch stays intact. [Repository: `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`, `runtime/profiles/integrations/artifact-lock.json`, `internal/host/integrations_linux.go`]

Focused acceptance for the eventual bump:

- `python3 scripts/test-profile-runtime-build.py`: target selection, cross-target version consistency and notice/build-information checks.
- Build integrations with `scripts/build-profile-runtime.sh --target linux-amd64 integrations <new-absolute-output>` and separately `linux-arm64` on their native builders; run `python3 scripts/test-integrations-runtime.py <output> <matching-core-runtime>` on each. Verify version execution, binary architecture, all file/component hashes and licence records, then write/verify the complete core+integrations release manifest as documented in `docs/operations.md`.
- `./scripts/test-focused.sh --area go --go-package ./internal/host` and the same for `./internal/daemon`: version acceptance, own-machines lifecycle, SSH config and disconnect behavior.
- `./scripts/test-tailscale-uids.sh` after the lock is raised, on each target: the real candidate must enforce distinct-UID LocalAPI denial and locked shields-up preferences. The script otherwise downloads the **old** pin, so running it before the bump would not qualify the candidate.
- `./scripts/test-focused.sh --area browser --spec own-machines.spec.ts` covers the guided UI flow using synthetic peers. It is not a substitute for the native UID check.

These follow the boundaries in `TESTING.md`. Networkless UID tests do not prove systemd lifecycle or live-peer inbound isolation. A disposable authenticated tailnet smoke test can additionally check login, existing-peer listing, SSH through `nc`, upgrade/restart and revocation without using customer nodes. No real tailnet or arm64 execution was tested in this research.

## 3. Product features touched

- **Own machines / Omat koneet:** `internal/daemon/own_machines_linux.go` renders the per-user systemd unit and locked `alpha0` config, performs interactive login/status/peer discovery, creates SSH `ProxyCommand` entries and handles removal/logout. It runs `--tun=userspace-networking`, opens no shared proxy listener, disables accepted DNS/routes and the SSH/web servers, and locks shields up. Keep those invariants unchanged.
- **Native SSH access and disconnect-all:** `internal/daemon/ssh_config_linux.go`, `internal/daemon/disconnect_all_linux.go` and the own-machines connection probes consume the per-user node/SSH configuration.
- **Settings and connection UI:** `web/src/app/ownMachines.ts`, `web/src/app/OwnMachines.tsx`, `web/src/components/OwnMachines.tsx` and `web/src/app/ownMachineUse.tsx`; no UI/schema change is required for the bump.
- **Release acceptance:** `internal/host/integrations_linux.go` rejects mismatched integrations versions before installation; generated component and licence records must describe the candidate bytes.

## 4. Optional capabilities — outside the bump

**Recommend one optional follow-up: peer encryption diagnostics.** The added status protocol fields could explain whether a selected peer's current or last session used the hybrid handshake. Add narrowly scoped fields to the daemon's peer projection, `contracts/v1/`, generated types and own-machines UI, with tests for absent, current and historical values. Label the historical value accurately; do not imply that an older peer is unreachable or that a previous session is current. Hybrid negotiation itself needs no new UI or product setting. [U2, U4; product paths above]

Azure workload-identity authentication is another upstream capability, but supporting it would require an explicit credential/authority design, login flow and tests; it is not a replacement for the existing person's interactive login. Do not enable Serve, connectors, inbound routing or a host-wide proxy as part of this version update. [U2; `internal/daemon/own_machines_linux.go`]

## 5. Evidence and limits

Completed: release/latest/tag metadata retrieval; complete tagged-source comparison; both versions' amd64/arm64 downloads and checksum verification; ELF/module/size inspection; candidate amd64 CLI and daemon version execution; successful scratch notice generation and retained-licence comparison. No pin, lock, notice or production code was changed. Full runtime builds, native UID tests, browser tests, live-tailnet checks and arm64 execution remain for the bump worker. The verdict means no product adaptation was identified, not that those unrun checks passed.

Report validation: `python3 scripts/validate-project-view.py` passed (17 pages); `git diff --check` passed. No issue metadata changed.

### Upstream sources

- **U1 — release metadata:** https://github.com/tailscale/tailscale/releases/tag/v1.106.5 ; https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.5 ; https://api.github.com/repos/tailscale/tailscale/releases/latest
- **U2 — dated release notes:** https://tailscale.com/changelog (December 2, 3 and 11, 2026 entries).
- **U3 — stable distribution:** https://pkgs.tailscale.com/stable/ ; append `.sha256` to each archive URL in U5 for its upstream checksum.
- **U4 — source delta:** https://github.com/tailscale/tailscale/compare/v1.104.7...v1.106.5 ; complete sources https://codeload.github.com/tailscale/tailscale/tar.gz/refs/tags/v1.104.7 and https://codeload.github.com/tailscale/tailscale/tar.gz/refs/tags/v1.106.5 . Relevant paths: `go.mod`, `LICENSE`, `PATENTS`, `ipn/ipnserver/actor.go`, `ipn/localapi/`, `ipn/conffile/`, `ipn/ipnstate/`, `cmd/tailscale/cli/`, `feature/conn25/`, `wgengine/`.
- **U5 — inspected artifacts:** https://pkgs.tailscale.com/stable/tailscale_1.106.5_amd64.tgz ; https://pkgs.tailscale.com/stable/tailscale_1.106.5_arm64.tgz ; https://pkgs.tailscale.com/stable/tailscale_1.104.7_amd64.tgz ; https://pkgs.tailscale.com/stable/tailscale_1.104.7_arm64.tgz . Sizes, member hashes and dependency counts above are direct measurements of these bytes.
- **U6 — source/module metadata:** https://proxy.golang.org/tailscale.com/@v/v1.106.5.info ; https://proxy.golang.org/tailscale.com/@v/v1.106.5.mod ; module sources and sums selected by each binary's embedded build information, verified by the repository notice generator against https://sum.golang.org .
- **U7 — tag identity/signature status:** https://api.github.com/repos/tailscale/tailscale/git/ref/tags/v1.106.5 ; https://api.github.com/repos/tailscale/tailscale/git/tags/051131ddb8d04fc5d29b248c27f5705ca55266d7 .
