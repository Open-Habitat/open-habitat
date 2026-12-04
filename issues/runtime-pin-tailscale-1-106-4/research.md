Verdict: safe-to-bump

# Tailscale 1.106.4 runtime assessment

Assessed 2026-12-04 against product commit `88343aa214c1fb0b000201467509abe431e88eec`. This is a recommendation for a mechanical bump of **both** `tailscale` and `tailscaled`, not release qualification. No product adaptation was identified. Native archive/UID checks below remain necessary when implementing it.

## 1. Installability and upstream changes

### Release identity and compatibility

GitHub reports v1.106.4 as the latest non-prerelease, published **2026-12-04 05:58:52 UTC**; it was only hours old at inspection. The changelog labels it December 3, while the publication timestamp is December 4. The changelog identifies 1.106.0–1.106.2 as release candidates, with 1.106.3 the preceding stable release. Neither latest-release metadata nor the stable package index showed a successor or withdrawal. [S1–S3]

The main Linux-relevant addition in 1.106 is hybrid post-quantum WireGuard handshakes between capable peers; 1.106.4 adds their visibility in status JSON (`Protocol`) and verbose output. Linux multi-peer throughput and startup-health reporting improve. Azure workload identity token discovery and configurable token-exchange retry attempts are additional opt-in capabilities. None requires changing Habitat's interactive, per-person node setup. [S2]

The GitHub comparison reports 408 commits, but its file response stops at 300 files. To avoid treating that truncated response as the complete diff, both tagged source archives were downloaded and compared: 677 changed files. Relevant endpoint-to-endpoint findings: [S4]

- `ipn/conf.go`, `ipn/conffile/conffile.go`, `cmd/tailscale/cli/nc.go` and `ipn/localapi/localapi.go` are unchanged. Habitat's `alpha0` locked configuration, userspace TCP dial and existing LocalAPI calls therefore retain their source interfaces.
- `ipn/ipnstate/ipnstate.go` adds optional peer `Protocol`; Habitat decodes selected fields with ordinary `json.Unmarshal`, so the extra field does not break its parser.
- `cmd/tailscale/cli/up.go` adds `--auth-exchange-attempts`, defaulting to one attempt, and changes some login/watch internals. Habitat does not supply workload-identity credentials. Login and reconnect still deserve the focused checks below.
- `ipn/localapi/cert.go` adds a read-only cached-certificate status endpoint. The Serve authorization error text becomes root-only wording, but the inspected `serve.go` endpoint diff changes that message, not the authorization logic. Several security fixes mentioned in the commit history were already backported to 1.104.7: commit titles alone are not evidence of a newly breaking change.
- WireGuard, gVisor, networking and control-plane internals change. This is not a claim that the network implementation is identical; it is a finding that Habitat need not change its contract to consume it.

### Engines and targets

These are upstream **static Go executables**, not npm packages or Node native addons. Both tags require Go **1.27.4** in `go.mod`; all four downloaded executables embed that Go version. Habitat's actually checked-in Node pin is **22.23.5**, which is irrelevant to running these binaries. Upstream's web-client build moves to Node 26/pnpm, but Habitat neither builds that web client nor installs its dependencies: the embedded `web-client-prebuilt` module version is unchanged. No Node upgrade is needed. [S4; `runtime/core/artifact-lock.json`]

Both official tarballs downloaded successfully, and computed SHA-256 values matched their `.sha256` endpoints. ELF inspection identifies static x86-64 and AArch64 respectively, with no external libc/Node ABI dependency. Each tarball contains the CLI, daemon and upstream systemd files; Habitat extracts the two executable members, not the upstream host-wide service. [S3, S5; `scripts/integrations-runtime-build.py`]

| Target | Compressed bytes | CLI bytes | Daemon bytes | Archive SHA-256 |
| --- | ---: | ---: | ---: | --- |
| linux-amd64 | 41,759,804 | 34,493,716 | 44,557,429 | `b2ed0c7b6109669d690ceef57e9112a0fc24f45c5cafacdc2ae999a91d1050f1` |
| linux-arm64 | 38,399,642 | 32,075,908 | 41,497,793 | `60f9338104b1fef6cb1a9bfc2343ada46af245f31ec725851df267b8fa4d987d` |

These are measured upstream sizes, not final integrations archive sizes. Per-member hashes for the implementation worker, still to be independently checked when updating the lock: [S5]

| Target/member | SHA-256 |
| --- | --- |
| amd64/tailscale | `b96607410afcb8e8d24d03ae98ab34202879955e5b6742f08db590d73d0a6f88` |
| amd64/tailscaled | `cd3b87de81ef21bc312c0ea16339264593e1f6671df45ddd0e31b82d6c54d6b0` |
| arm64/tailscale | `701dfbd9be1a5170423bd5b01a6e8d21d27cfc692915b5bc28d0557dc8320629` |
| arm64/tailscaled | `809ee38942ec903502357dc664d34c62258c5589456cbb939aa715b0a08203c3` |

### Licensing and supply chain

The tagged upstream BSD-3-Clause LICENSE is byte-identical between versions. More importantly, candidate notices were generated in scratch using `scripts/go-binary-notices.py` from **both architectures together**, separately for CLI and daemon. Their embedded module lists agree across architectures. After ignoring version strings in section headings, every retained licence/notice section is text-identical to the checked-in 1.104.7 notices. The daemon drops the `gonotify/v3` licence section because that dependency disappeared. There are no added licence sections. This checks bundled module notices rather than assuming the top-level licence covers everything. [S4, S5; existing `tailscale-THIRD-PARTY-NOTICES` and `tailscaled-THIRD-PARTY-NOTICES`]

Embedded dependency changes are upgrades to existing AWS SDK modules, `klauspost/compress`, `golang.org/x/*`, WireGuard and gVisor, with `gonotify/v3` removed from the daemon. Neither executable adds a new module path. The broader repository `go.mod` also adds go-jose/v4 and a build-tool module, but neither appears as a newly shipped dependency in these two binaries. The notice generator successfully verified module checksums through the Go proxy/checksum database. Its first attempt with Go 1.27.1 failed because it deliberately sets `GOTOOLCHAIN=local`; rerunning with a scratch Go 1.27.4 toolchain succeeded. This is a notice-generation prerequisite, not a new installed-host runtime requirement. [S4, S5; `scripts/go-binary-notices.py`]

Npm registry signatures, npm provenance attestations and npm lifecycle scripts are **not applicable** to this artifact channel. The builder copies digest-locked executable bytes and runs no upstream installer or package-manager hook. Sources remain `tailscale/tailscale` and `pkgs.tailscale.com`; no repository relocation was observed. Maintainer continuity beyond this public release metadata was not independently audited. [S1, S3; `scripts/integrations-runtime-build.py`]

The annotated tag object is `88274021ae9e516526b3ff9271d37a89bcb7c73a`, resolving to commit `495fc46e0376ace00c2c941cafd9d43a7be01e73`. The CLI's reported revision is the tag-object identifier, so it is not evidence of a mismatched release. GitHub reports the SSH tag signature as **unverified / unknown_key**, as it does for the prior tag. No independently verified binary provenance attestation was established. HTTPS checksums provide integrity evidence, not independent publisher authentication. This is an existing channel limitation, not a newly observed supply-chain regression. [S6]

## 2. Mechanical bump scope and checks

Change together:

1. `runtime/profiles/integrations/artifact-lock.json`: the two archive URLs/names/hashes, and all four tool versions, archive/member references and member hashes.
2. Regenerate `runtime/profiles/integrations/tailscale-THIRD-PARTY-NOTICES` and `tailscaled-THIRD-PARTY-NOTICES` with Go 1.27.4 or newer. Supply both target binaries to each generation and use `check` against all four afterwards.
3. Update accepted versions in `internal/host/integrations_linux.go`, matching fixtures in `internal/host/integrations_linux_test.go`, and version assertions in `scripts/test-integrations-runtime.py`.
4. Rebuild integrations for each native target; regenerate the archive's component/file/licence inventory, `artifact.json` and release manifest/digests through the normal builders. These are generated release outputs, not hand-edited source records.

No npm/package lock, product `go.mod`/`go.sum`, browser lock, Cargo lock/crate licence record or core-tool version change is implied. No carried Tailscale source patch exists in this packaging path. Preserve the product's separate user-service and locked-config implementation. The operations guide's illustrative Tailscale 1.104.4 mention is already stale; if its version list is refreshed during the bump, it should agree with the new pin. [Repository sources: `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`, `internal/host/integrations_linux.go`, `runtime/profiles/integrations/artifact-lock.json`, `docs/operations.md`]

Focused evidence required during implementation:

- `python3 scripts/test-profile-runtime-build.py`: target/lock consistency and notice enforcement.
- Native `scripts/build-profile-runtime.sh --target linux-amd64 integrations <new-absolute-output>` and the corresponding arm64 build: locked bytes, notices and inventory. Then run `python3 scripts/test-integrations-runtime.py <build-output> <matching-core-runtime>` explicitly for target executable versions and archive checks; the builder does not invoke that test itself. Follow `docs/operations.md` to assemble and verify each complete release manifest with its matching core.
- `scripts/test-focused.sh --area go --go-package ./internal/host` and `--go-package ./internal/daemon`: integration closure/version acceptance, own-machines lifecycle, status parsing and disconnect behavior.
- `scripts/test-tailscale-uids.sh` on the updated lock: real candidate daemon, owner/foreign-UID LocalAPI status and dial denials, and locked shields-up enforcement. Its networkless container does **not** prove installed systemd lifecycle or live-peer inbound isolation.
- `scripts/test-focused.sh --area browser --spec own-machines.spec.ts` for the connect/grant/check/remove interface. This synthetic browser evidence does not replace the real daemon/UID check.

Research execution: both tarballs/checksums and source trees inspected; both notices generated successfully with Go 1.27.4; both amd64 version commands report 1.106.4. Arm64 execution, complete runtime builds, UID/container tests, live-tailnet interoperability and browser tests were **not run** in this report-only task. `python3 scripts/validate-project-view.py` passed (15 pages), and `git diff --check` passed; these are the report's landing checks. [Commands and scope: `TESTING.md`, `scripts/test-tailscale-uids.sh`, `scripts/test-integrations-runtime.py`]

## 3. Product features touched

- **Own machines / Tailscale sign-in, discovery, status and disconnect:** `internal/daemon/own_machines_linux.go` runs a per-person userspace-networking node, reads LocalAPI status/prefs and controls login/logout. Its configuration sets `Locked`, `ShieldsUp`, disables DNS/routes and uses a private runtime directory. The generic disconnect entry also passes through `internal/daemon/disconnect_all_linux.go`.
- **SSH access to personal machines:** the same daemon file produces SSH configuration using the pinned `tailscale nc` as the transport, performs reachability checks and manages access grants. Changing the network implementation can affect these paths even though the `nc` source interface is unchanged.
- **Own-machines UI and agent resource visibility:** `web/src/app/OwnMachines.tsx`, `web/src/app/ownMachines.ts`, `web/src/app/agentResources.ts`, and `contracts/v1/own-machines.schema.json` consume the daemon's product view, not raw verbose CLI text. No schema change is necessary for the bump.
- **Install/upgrade acceptance:** `internal/host/integrations_linux.go` enforces the paired tool versions and closure. An artifact-lock-only edit would fail acceptance.

## 4. Optional capabilities — not part of this bump

**Recommend considering a per-connection hybrid-PQ indicator later**, only if users need transport diagnostics. The upstream status field describes a current session and may be absent without one; it must not become a permanent “secure device” badge. Habitat would need to retain that field in its daemon peer model, extend the own-machines contract, render an appropriately qualified indicator and test old-peer/no-session cases. Encryption negotiation itself needs no new Habitat UI or configuration. [S2, S4; product paths above]

The new cached-certificate status endpoint could support future Serve/TLS diagnostics, but Habitat currently does not manage Serve certificates. Adopting it would first require a product decision about exposing services and inbound access; it should not be folded into an outbound, shields-up node bump. Azure workload-identity automation similarly needs a separate authentication/credential-authority design, not additional flags in the existing personal login flow. No new issue or feature implementation is included here. [S2, S4; `internal/daemon/own_machines_linux.go`]

## 5. Verdict rationale

**Safe-to-bump:** both target artifacts exist, checksum and licence generation succeed, dependencies introduce no new shipped module path or licence text, and the product's consumed config/dial/status interfaces need no adaptation. The paired version constants and notices are mechanical packaging changes. The release's young age and unverified tag-signature status are disclosed, not represented as testing or authenticated provenance. A failure of the candidate's UID/configuration tests or native archive checks must stop the implementation rather than weakening the protections to make it pass.

## Sources

All upstream sources accessed 2026-12-04. Repository paths refer to the product revision stated above.

- **S1 — Release metadata:** https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.4 and https://api.github.com/repos/tailscale/tailscale/releases/latest ; human release page: https://github.com/tailscale/tailscale/releases/tag/v1.106.4
- **S2 — Official changelog:** https://tailscale.com/changelog (1.106.3 and 1.106.4 entries).
- **S3 — Official distribution index:** https://pkgs.tailscale.com/stable/
- **S4 — Upstream comparison and complete source:** https://github.com/tailscale/tailscale/compare/v1.104.7...v1.106.4 ; https://codeload.github.com/tailscale/tailscale/tar.gz/refs/tags/v1.104.7 ; https://codeload.github.com/tailscale/tailscale/tar.gz/refs/tags/v1.106.4 . Referenced paths (`go.mod`, `LICENSE`, `ipn/*`, `cmd/tailscale/cli/*`) were compared within these tagged trees.
- **S5 — Measured artifacts:** https://pkgs.tailscale.com/stable/tailscale_1.106.4_amd64.tgz and https://pkgs.tailscale.com/stable/tailscale_1.106.4_arm64.tgz ; checksums at the same URLs with `.sha256` appended. Sizes, ELF/build-info observations, module lists and notice comparisons above are this report's measurements of those bytes.
- **S6 — Tag identity/signature metadata:** https://api.github.com/repos/tailscale/tailscale/git/ref/tags/v1.106.4 ; https://api.github.com/repos/tailscale/tailscale/git/tags/88274021ae9e516526b3ff9271d37a89bcb7c73a ; prior tag resolved through https://api.github.com/repos/tailscale/tailscale/git/ref/tags/v1.104.7 .
