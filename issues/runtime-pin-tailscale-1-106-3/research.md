Verdict: safe-to-bump

# Tailscale 1.106.3 runtime assessment

Assessed 2026-12-03 against repository commit `5ab04bbd2`. This is a mechanical integrations-runtime update, including its notices and verifier expectations, not permission to enable new networking features. No product adaptation was identified in the interfaces Habitat uses. Native isolation and archive acceptance checks below remain the bump's acceptance criteria; this research did not run them with a changed lock.

## 1. Installability and upstream changes

### Release and compatibility

The upstream release API reports a non-draft, non-prerelease `v1.106.3`, published **2026-12-02 at 23:29:23 UTC**: less than one day old at assessment. The stable package index offers both required archives. The changelog calls 1.106.0–1.106.2 testing candidates; they are not intervening stable deployment steps. No newer stable release appeared in the inspected index. Sources: [release metadata](https://api.github.com/repos/tailscale/tailscale/releases/tags/v1.106.3), [stable index](https://pkgs.tailscale.com/stable/), [December 2 changelog](https://tailscale.com/changelog#2026-12-02).

The release adds hybrid post-quantum WireGuard handshakes for compatible peers, Azure identity-token generation, and authentication exchange retry control. Linux gets better concurrent-peer throughput. Startup health reporting and recovery of log uploads improve. These are upstream capabilities, not promises that Habitat's userspace networking path realizes the kernel-TUN throughput gain. Source: changelog above.

Reviewed the upstream comparison, module manifests, and changes around LocalAPI, preferences and Serve authorization. The GitHub compare API says **diverged**, with 405 head-side commits; its first response is truncated, so commit listings alone are not a complete endpoint diff. The downloadable comparison diff was also inspected. Important behavior changes include stricter root-only Serve path/socket authorization, removal of PROXY protocol, and Taildrop symlink hardening. Habitat neither serves paths through Tailscale nor enables its SSH/web server or Taildrop workflow. Its LocalAPI status/login/logout/preferences and `tailscale nc` usage do not require a matching product contract change. This is scoped interface review, not a line-by-line audit of every upstream change. Sources: [comparison](https://github.com/tailscale/tailscale/compare/v1.104.7...v1.106.3), [LocalAPI source](https://github.com/tailscale/tailscale/blob/v1.106.3/ipn/localapi/localapi.go), [Serve authorization](https://github.com/tailscale/tailscale/blob/v1.106.3/ipn/localapi/serve.go); repository `internal/daemon/own_machines_linux.go`.

These are precompiled **static Go executables**, not npm packages. Both downloaded architectures embed Go 1.27.4 and `CGO_ENABLED=0`; `file` reports the expected x86-64/AArch64 architecture and static linkage. No Node engine, npm native addon, system Go runtime or new shared-library requirement is introduced. Habitat's actual core Node lock is **22.23.5**, unrelated to this binary update. The upstream web-client build moving to Node 26/pnpm concerns upstream source builds, not execution of these archives. Sources: downloaded artifacts below, [candidate go.mod](https://github.com/tailscale/tailscale/blob/v1.106.3/go.mod), comparison, `runtime/core/artifact-lock.json`.

### Licence and dependency evidence

The tagged root LICENSE is byte-identical between versions (BSD-3-Clause). Generated candidate notices successfully for **both binaries and both architectures**, using `scripts/go-binary-notices.py` in disposable scratch. Each binary's normalized embedded module list is identical across architectures. The generator verifies dependency module sums through the Go checksum database and retrieves licence texts. Comparing notice sections by module name, ignoring version headings: all retained licence bodies are unchanged; the daemon loses the gonotify licence section. No new linked module name was found. Updated linked modules include AWS SDK components, klauspost/compress, Go x packages, wireguard-go and gVisor. The whole source go.mod also changes build-only/non-shipped dependencies; it must not be mistaken for the shipped binary closure. Sources: [old LICENSE](https://github.com/tailscale/tailscale/blob/v1.104.7/LICENSE), [new LICENSE](https://github.com/tailscale/tailscale/blob/v1.106.3/LICENSE), both go.mod versions, artifact embedded build information, existing `tailscale-THIRD-PARTY-NOTICES` and `tailscaled-THIRD-PARTY-NOTICES`.

Notice generation needs a **Go 1.27.4 or newer helper** because the candidate module declares that minimum. The initial attempt with Go 1.27.1 was refused by `GOTOOLCHAIN=local`; repeating with a disposable native Go 1.27.4 succeeded. This is a notice-generation prerequisite, not a change to the product runtime or a reason to raise unrelated pins. The scratch copy changed only the generator's temporary-directory location.

### Supply chain and targets

The distribution remains `tailscale/tailscale` source plus `pkgs.tailscale.com/stable` artifacts; no repository migration is evident. Maintainer authorization/history was not independently audited. npm registry signatures, npm provenance and npm install scripts are **not applicable**. Habitat extracts locked executable members without executing the archive's systemd/install material (`scripts/integrations-runtime-build.py`). Both archive SHA-256 values matched upstream `.sha256` responses. That is transport/distribution integrity evidence, not independent publisher attestation; no Sigstore/SLSA verification was performed. The binary version strings include upstream build commits distinct from the public tag display, so a version string alone is not source-reproducibility proof.

Measured downloaded sizes (bytes):

| Target | 1.104.7 archive | 1.106.3 archive | Candidate CLI | Candidate daemon |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 41,386,551 | 41,757,022 | 34,493,835 | 44,547,331 |
| linux-arm64 | 38,069,792 | 38,426,591 | 32,078,155 | 41,497,695 |

The compressed increases are 370,471 and 356,799 bytes respectively. Each target downloads one archive containing both executables, not a separate archive per tool. Candidate archive hashes:

- amd64: `ac5448a454988d2463aca4676ba90a930d4c810169c1fd691c20c046692435e2`
- arm64: `d02e91069fcb8cb6031cfc00d406db240905adc2f89d5937bd6a5d402ef4f2cb`

Sources: [amd64 archive](https://pkgs.tailscale.com/stable/tailscale_1.106.3_amd64.tgz), [arm64 archive](https://pkgs.tailscale.com/stable/tailscale_1.106.3_arm64.tgz), their `.sha256` endpoints, and equivalent 1.104.7 downloads. Both native arm64 executables returned version 1.106.3. amd64 execution was not tested.

## 2. Bump scope and proof

Change together:

1. `runtime/profiles/integrations/artifact-lock.json`: two archive records (filename, URL, digest) and four tool records (version, archive/member paths, **extracted executable** digest). Archive hashes are not executable hashes.
2. Regenerate `tailscale-THIRD-PARTY-NOTICES` and `tailscaled-THIRD-PARTY-NOTICES`, passing each tool's two architecture binaries to the notice generator. Keep BSD-3-Clause and the existing notice ownership references.
3. Update both tool versions in `internal/host/integrations_linux.go`, the fixtures in `internal/host/integrations_linux_test.go`, and version assertions in `scripts/test-integrations-runtime.py`.
4. Rebuild each target's integrations archive. The builder regenerates component/file digests and licence membership; the release manifest must bind the new archive bytes. Follow the native-target build and verification procedure in `docs/operations.md`, “Build and verify runtime archives”.

No npm package-lock, browser lock, Cargo/crate record, core agent-tool constant, Ubuntu requirement or wire schema regeneration is needed. There is no carried Tailscale source patch: these are upstream binaries. The integrations Microsoft scope patch and core bridge patch are unrelated and stay unchanged. Sources: `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`, `runtime/profiles/integrations/artifact-lock.json`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`.

Focused acceptance after changing the pin:

- `python3 scripts/test-profile-runtime-build.py`: target/lock consistency. After building, `python3 scripts/test-integrations-runtime.py <integrations-output> <core-runtime-directory>` checks the archive and native tool versions using the matching core.
- `./scripts/test-focused.sh --area go --go-package ./internal/host` and the corresponding `./internal/daemon` run: closure/version refusal and OwnMachines lifecycle/config/SSH behavior.
- `./scripts/test-tailscale-uids.sh`: actual newly pinned binaries, owner LocalAPI access, foreign-UID status/nc/prefs refusal and locked shields-up enforcement. Its networkless container does **not** prove live-tailnet connectivity or systemd lifecycle.
- Native `build-profile-runtime.sh integrations` for each target, then manifest/closure verification with that target's core. This proves extraction, notices, file records and executable architecture, not provider connectivity.
- A disposable real-tailnet connect/status/outbound SSH/disconnect smoke test is valuable for new handshake/network-stack behavior; it is not replaced by fake-peer tests. No live-tailnet test was performed here.

Sources: `TESTING.md`, named scripts, `internal/daemon/own_machines_uid_linux_test.go`, `internal/host/integrations_linux_test.go`.

## 3. Product features touched

**Own machines / outbound SSH access** is the direct consumer. `internal/daemon/own_machines_linux.go` manages a per-person userspace-networking daemon, locked configuration, private LocalAPI socket, login/status/peer discovery, SSH grants and `ProxyCommand tailscale --socket=… nc`. Its config keeps shields up and disables route/DNS acceptance, Tailscale SSH server and web client. The private socket directory is the cross-user boundary; binary changes must not weaken it.

`internal/gateway/own_machines_linux.go` routes the feature; `contracts/v1/own-machines.schema.json` describes its browser contract. `web/src/app/OwnMachines.tsx`, `web/src/components/OwnMachines.tsx`, `web/src/app/ownMachines.ts` and `web/src/app/ownMachineUse.tsx` expose setup/status/use. `internal/host/integrations_linux.go` enforces shipping the exact CLI/daemon pair. No browser change follows merely from the pin. Sources: these repository paths and their adjacent tests.

## 4. Optional capabilities, not bump work

- **Post-quantum transport:** upstream enables hybrid handshakes between supporting peers automatically; Habitat needs no new switch. A future status indicator would require a reliable native observation, a contract field and UI explanation; do not infer per-connection protection from the installed version alone.
- **Azure workload-identity authentication:** a separate unattended-machine enrollment proposal could use upstream Azure token generation and `auth-exchange-attempts`. It needs an explicit credential ownership/lifecycle design and must not silently replace the person's interactive tailnet login.
- **Read-only certificate status / resumable IPN bus:** the diff adds native endpoints that could support certificate diagnostics or event-driven state. Habitat currently has no Tailscale certificate management feature; adopting these needs concrete product demand and daemon/contract work, not extra endpoints exposed during a bump.

Sources: December 2 changelog, `client/local/cert.go` and `ipn/localapi/localapi.go` in the upstream comparison. These are proposals only; no follow-up issue or implementation is included.

## 5. Conclusion and research checks

**Safe to bump mechanically**, with the focused acceptance above. Evidence establishes available dual-target static artifacts, matching published archive checksums, unchanged retained licence bodies and no required adaptation to the product's used interfaces. Very young release age and untested live transport remain explicit limits, not evidence of a regression or grounds to assert production qualification.

Research executed: four archive downloads/inspection; candidate checksums; native arm64 version commands; both cross-architecture notice generations; upstream metadata, module/licence and targeted source-diff review. No pin, lock, production configuration or generated notices were changed. Report validation: `python3 scripts/validate-project-view.py` and `git diff --check`.
