Verdict: safe-to-bump

# Node 22.24.0 runtime assessment

Assessed 2026-12-09 against repository commit `daa0473ca52bb1da1368c5ddbb49c0e4da65aa00`. This is a mechanical Node update, including the existing version assertions, not a dependency refresh or feature change. No product adaptation was identified. Native archive builds and acceptance checks remain the bump worker's responsibility; this report does not claim release qualification.

## 1. Installability and upstream evidence

### Release identity, changes and compatibility

The [distribution index](https://nodejs.org/dist/index.json) identifies 22.24.0 as the newest Node 22 release, Jod LTS, and a security release. **Publication dates disagree:** the index says December 7, 2026; the [tagged changelog](https://github.com/nodejs/node/blob/v22.24.0/doc/changelogs/CHANGELOG_V22.md), final release commit and [download directory](https://nodejs.org/dist/v22.24.0/) say December 9. Treat this as a same-day release, not an established two-day-old one. The announced [blog URL](https://nodejs.org/en/blog/release/v22.24.0) returned HTTP 404 during this assessment; the tagged changelog and actual downloads were available. There is no evidence in the index of withdrawal or a newer 22.x release.

The [comparison](https://github.com/nodejs/node/compare/v22.23.5...v22.24.0) contains 59 commits. Its API file list stops at 300 files, so the complete downloadable `.diff` was also inspected. The changes concentrate on TLS, HTTPS and HTTP/2 security/correctness, proxy-credential error redaction, heap-snapshot permission checks and bundled dependency updates. Important behavior corrections include explicit `ca: []` becoming an empty trust store, stricter session resumption/SNI/client-authorization checks, preventing per-request identity-check reuse, IPv6 identity validation, and stopping work on destroyed sockets. These are intentional security restrictions, not a reason to preserve the old behavior. No public API removal, Node ABI change or required Habitat code migration was found. These corrections deserve network/streaming coverage, not a blanket claim that nothing changes.

The index retains npm 10.9.9, V8 `v12.4.254.21`, libuv 1.51.0 and native module ABI 127. Updated bundled code includes OpenSSL 3.5.10, zlib 1.4, zstd 1.6.0, simdjson 5.3.0, minimatch 10.2.6, nbytes 0.1.5, Corepack 0.37.0, llhttp 9.5.0 and Undici 6.29.2. The diff also raises minimatch's brace-expansion dependency constraint; these are Node's vendored inputs, not new Habitat npm dependencies. Sources: index, tagged changelog and full comparison above.

[`BUILDING.md`](https://github.com/nodejs/node/blob/v22.24.0/BUILDING.md) is byte-identical between the two tags. Official x64 and arm64 binaries retain Linux kernel >=4.18, glibc >=2.28 and libstdc++ >=6.0.25 requirements, compatible with the project's Ubuntu 24.04 target. Node itself is a native executable, not an npm package needing another Node. The downloaded x64 binary executed successfully and reported 22.24.0, ABI 127 and N-API 10. Using that binary and its bundled npm `semver`, **every declared Node engine range in both checked-in runtime npm locks accepted 22.24.0**. In particular Pi 1.5.2 requires >=22.19.0. This proves declared compatibility, not every dependency's runtime behavior.

### Licences and supply chain

The [top-level LICENSE](https://github.com/nodejs/node/blob/v22.24.0/LICENSE), including third-party notices, is byte-identical to 22.23.5; both downloaded target archives contain exactly that text. Node remains MIT with the included dependency terms, not a blanket MIT grant for all bundled code. In the full diff, zlib's licence updates dates/formatting without changing its permission conditions; the separate llhttp `LICENSE-MIT` disappears, but its MIT notice remains in Node's aggregate LICENSE. No new restrictive licence was identified. Preserve the supplied aggregate notice in each runtime archive as the existing builders do.

The actual input channel is `nodejs.org/dist`, **not** the npm `node` package. The [npm node/22.24.0 endpoint](https://registry.npmjs.org/node/22.24.0) returned 404; this does not block the official binary download. [npm 10.9.9 metadata](https://registry.npmjs.org/npm/10.9.9) declares Artistic-2.0, Node `^18.17.0 || >=20.5.0`, the npm/cli repository and registry signatures; no `dist.attestations` field was present. Signature presence was inspected, not cryptographically verified. No npm provenance attestation is claimed for Node's binary archives.

The GitHub compare API reports the release commit signature as verified. The official checksum list and signed checksum document were fetched; both candidate archives match their listed SHA-256 values. The PGP checksum signature was **not independently verified against a trusted release key** in this run. No repository relocation or maintainer-transfer announcement was found in the reviewed sources; this is not a comprehensive maintainer-account audit. The missing blog page/date discrepancy is disclosed publication uncertainty, not evidence of compromise given the matching tag, binaries and checksums.

Node's binaries require extraction, not install scripts. `scripts/build-core-runtime.sh` and `scripts/build-profile-runtime.sh` run the bundled npm with `ci --ignore-scripts --no-audit --no-fund`. npm and Corepack themselves are build-archive contents, not copied into the shipped runtime; the builders retain Node's executable and LICENSE. Existing npm install-script markers (including keytar in integrations) remain ignored. Do not enable them to make this bump pass.

### Both archive targets

The following downloads were fetched in full and digest-checked against [SHASUMS256.txt](https://nodejs.org/dist/v22.24.0/SHASUMS256.txt):

| Habitat target | Upstream archive | Download bytes | Extracted `bin/node` bytes | SHA-256 |
| --- | --- | ---: | ---: | --- |
| linux-amd64 | node-v22.24.0-linux-x64.tar.xz | 31,188,248 | 124,721,368 | `d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2` |
| linux-arm64 | node-v22.24.0-linux-arm64.tar.xz | 30,307,896 | 122,187,976 | `2c80687029b236cb3db838be270e061391b6cee0bf32ac9aa303a3f15c405152` |

Both old and new directory listings round to 31 MB/x64 and 30 MB/arm64; an exact old-byte delta was not measured. These are upstream download sizes, not final Habitat archive sizes. The aggregate LICENSE is 145,485 bytes on each target. Arm64 execution was not tested.

Build each runtime on its native target: npm selects CPU-specific optional dependencies, including the Claude SDK packages in core. Unchanged ABI reduces addon risk but does not prove loading. Integrations retains optional keytar without executing its install script; its tests explicitly disable keytar for token storage. Sources: the two npm locks, `scripts/integrations-runtime-build.py`, `scripts/test-integrations-runtime.py`, `runtime/profiles/AGENTS.md` and the operations guide's runtime-build section.

## 2. Bump scope and proof

Update both targets together in **both** `runtime/core/artifact-lock.json` and `runtime/profiles/integrations/artifact-lock.json`: version, URL, prefix and SHA-256. Also update:

- `scripts/core-runtime-build.py`: hard-coded Node component version.
- `internal/host/release_closure_linux.go` and its test fixture: accepted core version.
- `scripts/test-integrations-runtime.py`: expected executable version.
- `scripts/test-real-pi-controller.sh`: x64 archive name and digest; its separate Pi modules archive is not a Node pin and must not be changed without cause.

The integrations builder already obtains the component version from its lock. Keep `runtime/core/package-lock.json` and `runtime/profiles/integrations/package-lock.json` unchanged unless a reproducible installation failure proves a separate change necessary: npm version and dependency specifications do not change. No browser lock, web lock, Rust tool pins, Cargo/crate licence records, Go-tool notices or Ubuntu minimum requirements need regeneration for this Node-only update.

Rebuild core **and** integrations for each target, generating fresh `licenses/node.txt`, complete file/component hashes, sizes, archive digests and `artifact.json`; write and verify a new release manifest. Do not reuse the previous core archive. Preserve `runtime/core/bridge-patch.json` and `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`: these patch unchanged npm packages, not Node sources, and the builders' exact-match assertions must still pass. Sources: the four build scripts, `scripts/integrations-runtime-build.py`, `internal/host/release_closure_linux.go` and `docs/operations.md`.

Focused evidence for the implementation worker:

1. `python3 scripts/test-profile-runtime-build.py` for lock/target selection and the builders' synthetic checks.
2. Native `build-core-runtime.sh` and `build-profile-runtime.sh integrations` builds with explicit `--target` for each architecture; actual `npm ci` establishes installation with scripts disabled.
3. Host release-closure tests, including `TestReleaseClosureBuiltCore` with `OH_CORE_ARTIFACT_DIR` pointing at the new output, plus executable architecture and npm CPU checks. Generate/verify the combined manifest as documented in operations.
4. Run `scripts/test-integrations-runtime.py` against the fresh integration/core payloads using its documented positional inputs. Verify the Microsoft tools' startup and MCP handshake, not just `node --version`.
5. Run focused daemon tests with the candidate Node selected for native fixtures, then the real-Pi controller fixture with its updated candidate artifact. Cover streaming/abort/resume and the companion's approval restrictions; existing synthetic tests are not real-provider TLS evidence.

A native arm64 build and smoke test cannot be replaced by x64 success or a Go closure fixture. Use the standard integrated clean gate before a gated release, not as evidence already obtained by this research.

## 3. Product features touched

- Conversations, streaming, tools and resume: `internal/daemon/conversation_linux.go`, `pi_rpc_linux.go`, `continuation_linux.go`, `held_linux.go`, and Pi under `runtime/core`. Node networking changes reach provider SDKs here.
- Titles, recap and workspace-icon suggestions: `internal/daemon/title_linux.go`, `recap_linux.go`, `workspace_icon_suggest_linux.go`; these launch the selected Node and bridge directly.
- Native agent delegation and agent commands: `runtime/core/agent-bin/pi`, `taskfleet-skills.mjs`, `internal/daemon/agent_path_linux.go`. Taskfleet/workmux binaries themselves are unchanged.
- Provider web search and server-side page reading: `runtime/core/page-reader-loader.mjs`, the locked web-search/page-reader npm packages and `internal/daemon/recap_linux.go`. Node changes their transport/runtime, not Chromium's sandbox or revision.
- Microsoft integration authentication and MCP tools: `scripts/integrations-runtime-build.py`, the integrations npm lock and `internal/host/integrations_linux.go`. The integration Pi wrapper deliberately uses core's Node; Microsoft wrappers use integrations' Node. Native Go integration executables are unaffected.
- Archive acceptance and activation eligibility: `internal/host/release_closure_linux.go`; a new binary with the old accepted-version constant must fail rather than be silently accepted.

## 4. New capabilities, separate from the bump

No new user-facing API capability worth a product proposal was identified in the tagged release notes or full diff. This release's value is security and reliability. New versions of bundled libraries do not imply Habitat should expose their APIs, and Corepack is not shipped as a product command. No feature spinoff is proposed. Do not change trust-store policy, enable Node permission mode or add new integration behavior as part of this update.

## 5. Verdict and evidence limits

**Safe-to-bump:** official binaries exist for both targets; their digests match; the native x64 executable and all declared npm engine ranges pass; platform requirements, ABI and aggregate licence terms remain compatible. The known source edits are mechanical version assertions and generated closure records. No regression, withdrawn release or product contract adaptation was identified.

Research performed: upstream index/changelog/full-diff/metadata inspection; full candidate downloads and digest checks; archive licence comparison; unchanged BUILDING/LICENSE comparison; native x64 version probe; complete core/integrations Node-engine range evaluation. Not performed: trusted-key PGP verification, npm signature verification, full npm installs, native arm64 execution, runtime archive builds, provider authentication or product integration tests. These limits must not be described as passing checks.

Repository validation for this report: `git diff --check` passed and `python3 scripts/validate-project-view.py` passed (15 pages). Only this research file is changed; pins, locks and issue metadata are untouched.
