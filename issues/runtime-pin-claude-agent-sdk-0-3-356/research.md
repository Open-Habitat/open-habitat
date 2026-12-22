Verdict: safe-to-bump

## Installability: 0.3.354 → 0.3.356

No breaking change or required product adaptation identified. Both intervening entries in the [SDK changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/v0.3.356/CHANGELOG.md) track Claude Code; the [CLI changelog](https://github.com/anthropics/claude-code/blob/v2.1.356/CHANGELOG.md) describes only reliability and bug fixes for 2.1.355 and 2.1.356. Comparing the [published SDK tarballs](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk), declarations match byte for byte. All 37 JS/MJS files match as a multiset after normalizing generated chunk references and SDK/CLI version strings. Package metadata, binary manifests and native executables change. The notes do not identify the individual native fixes.

Node ≥18.14.0 is unchanged; `runtime/core/artifact-lock.json` supplies 22.24.0 on both targets. Both npm locks already satisfy the peers: `@anthropic-ai/sdk` 0.129.0 (≥0.93.0), `@modelcontextprotocol/sdk` 1.32.1 (^1.29.0), `zod` 4.6.7 (^4.0.0). Only the same eight optional platform pins advance. No new dependencies, install scripts, native Node addons or compilation step.

At 19:16 UTC on 2026-12-22, npm marked 0.3.356 latest and next, about 34 minutes after publication (18:41:53 UTC). No deprecation; recheck before landing given the short release interval. Across the SDK and eight platform packages, publisher, maintainer and repository metadata were stable (no platform repository declared). Verified registry signatures for all nine packages at all three versions against [npm's public keys](https://registry.npmjs.org/-/npm/v1/keys). No `dist.attestations` advertised; signatures do not establish build provenance. Verified both endpoint versions' SDK and four Linux tarballs against signed SHA-512 integrity values and all four candidate `claude` SHA-256s against the SDK's `manifest.json`.

No declared licence change. SDK README and LICENSE and all four Linux LICENSE files are byte-identical across endpoints. The SDK still refers to README.md and native packages to LICENSE.md, under the same proprietary [terms](https://code.claude.com/docs/en/legal-and-compliance). No npm bundled dependency list or new licence notices; bundled JS compares equal as above. The native packages do not provide a per-library inventory, so unchanged notices cannot prove every embedded dependency unchanged.

### Linux archive inputs

Measured tarball bytes and npm unpacked bytes, not final archive sizes. Each CPU gets a prebuilt executable, not an npm postinstall download.

| Package | Download 354 → 356 | Unpacked 354 → 356 |
|---|---:|---:|
| SDK, both | 1,716,473 → 1,716,730 | 5,737,753 → 5,737,753 |
| linux-amd64 [x64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64) | 165,696,366 → 165,709,180 | 326,362,365 → 326,395,133 |
| linux-amd64 [x64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64-musl) | 160,534,609 → 160,565,575 | 317,003,563 → 317,019,947 |
| linux-arm64 [arm64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64) | 170,237,572 → 170,251,962 | 350,546,077 → 350,611,613 |
| linux-arm64 [arm64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64-musl) | 165,020,073 → 165,037,591 | 341,866,107 → 341,931,643 |

Ubuntu login uses the glibc variant (`internal/daemon/claude_login_linux.go`). Budget for both variants of the selected CPU: the registry declares libc but `runtime/core/package-lock.json` retains only OS and CPU selectors, and `scripts/core-runtime-build.py` inventories installed packages without excluding musl. With both, downloads including the SDK grow by 44,037 bytes on amd64 and 32,165 on arm64. Confirm actual inclusion in each native build.

## Mechanical bump and verification

1. Raise the direct SDK in `runtime/core/package.json` and `internal/daemon/pi-device-test/package.json`; keep both scoped bridge overrides pointing at the direct pin. Regenerate both adjacent locks in clean directories with `npm install --package-lock-only --ignore-scripts`. Review SDK and eight platform URLs, versions and integrity records; reject a nested bridge SDK.
2. Change the exact SDK version in `internal/host/release_closure_linux.go` and `internal/host/release_closure_linux_test.go`. No core/profile artifact-lock SHA-256s, Rust crate/licence records, `CoreAgentTools`, browser lock or Ubuntu requirements move. No SDK patch. Retain all nine exact-once replacements in `runtime/core/bridge-patch.json` for bridge 0.13.3, including the 5.6 catalog fallback (`runtime/core/AGENTS.md`).
3. Run `bash scripts/prepare-pi-test-deps.sh`, `node --test internal/daemon/pi-device-test/{bridge-tools,bridge-transcript,models}.test.mjs` and `go test ./internal/daemon -run 'TestClaude|TestBridgeProviderLimit'`. Check native auth status, pinned SDK usage, transcript handling, Pi tool approval and suppression of native web tools on restricted turns. Run `go test ./internal/host -run 'TestReleaseClosure|TestReleaseNPMLockCPU|TestReleaseExecutableArchitecture'` for nesting, pins and target validation.
4. On matching native hosts run `scripts/build-core-runtime.sh --target <linux-amd64|linux-arm64> <fresh-absolute-output>` for each target. Script-free npm ci and fresh packaging regenerate notices, file/component records and archive digests. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` and verify each same-platform release with integrations via `runtime-release manifest` (`TESTING.md`, `docs/operations.md`, “Build and verify runtime archives”). These are checks for the bump, not builds run during research.

## Product reach and new capabilities

`internal/daemon/claude_login_linux.go` runs native subscription authentication. `internal/daemon/subscription_usage_linux.go` and `claude_usage_helper.mjs` use the SDK and that executable for usage. `runtime/core/agent-bin/pi` and `internal/daemon/recap_linux.go` load the bridge for subscription turns and eligible recaps. The bridge patch governs child telemetry, WebSearch/WebFetch by turn mode, model IDs and limits, and rate warnings and reset times consumed by `internal/daemon/provider_limit_linux.go`. The direct Anthropic API-key path is separate.

Neither changelog nor the published API diff identifies a new capability to expose. Opus and Sonnet 5.6 support was already in the 2.1.354 baseline. No separate feature proposal or browser contract change follows from this update.
