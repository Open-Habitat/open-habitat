Verdict: safe-to-bump

## Installability: 0.3.354 → 0.3.357

No breaking change or required product adaptation found. The [SDK changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/v0.3.357/CHANGELOG.md) tracks Claude Code 2.1.355–357. The [Claude Code changelog](https://github.com/anthropics/claude-code/blob/v2.1.357/CHANGELOG.md) describes only bug fixes and reliability improvements for all three releases. It does not specify the native fixes. In the [published SDK packages](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk), declarations are byte-identical. All 37 JS/MJS files match as a multiset after normalizing generated chunk references and SDK/CLI version strings. Binary manifests and the native executables change.

Node ≥18.14.0 is unchanged and covered by 22.24.0 on both targets (`runtime/core/artifact-lock.json`). Both npm locks satisfy the unchanged peers: `@anthropic-ai/sdk` 0.129.0 (≥0.93.0), `@modelcontextprotocol/sdk` 1.32.1 (^1.29.0) and `zod` 4.6.7 (^4.0.0). The same eight optional platform packages advance in step. No new dependency, install script, native Node addon or compiler requirement.

At 04:46 UTC on 2026-12-23 the npm registry tagged 0.3.357 latest and next, about 111 minutes after publication at 02:55 UTC. Recheck before bumping given the rapid succession. Across the SDK and eight platform packages at all four versions, no deprecation, publisher, maintainer or repository change (platform packages omit repository). Verified all 72 registry signatures against [npm's keys](https://registry.npmjs.org/-/npm/v1/keys). No `dist.attestations` advertised: registry integrity is not build provenance. Verified SHA-512 against signed metadata for both versions of every tarball below and SHA-256 of all eight Linux executables against the corresponding SDK `manifest.json`.

No declared licence change. The SDK still points to README.md and the platform packages to LICENSE.md. The SDK README and LICENSE and all four Linux LICENSE files match byte for byte between endpoints. The existing [commercial terms](https://www.anthropic.com/legal/commercial-terms) still apply. No npm bundled dependencies declared or new notices found; the bundled JS comparison above covers embedded JS. The native packages provide no per-library inventory, so unchanged licence files cannot establish that every embedded component is unchanged.

### Linux archive inputs

Measured download bytes and npm unpacked bytes, not compressed core archive sizes. The platform packages supply prebuilt `claude` executables directly.

| Package | Download 354 → 357 | Unpacked 354 → 357 |
|---|---:|---:|
| SDK, both | 1,716,473 → 1,716,552 | 5,737,753 → 5,737,753 |
| linux-amd64 [x64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64) | 165,696,366 → 165,741,252 | 326,362,365 → 326,444,285 |
| linux-amd64 [x64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64-musl) | 160,534,609 → 160,572,384 | 317,003,563 → 317,069,099 |
| linux-arm64 [arm64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64) | 170,237,572 → 170,281,914 | 350,546,077 → 350,677,149 |
| linux-arm64 [arm64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64-musl) | 165,020,073 → 165,061,481 | 341,866,107 → 341,997,179 |

Ubuntu login selects glibc (`internal/daemon/claude_login_linux.go`). Budget for both variants of the target CPU: the core lock retains OS and CPU but not the registry's libc selector, and `scripts/core-runtime-build.py` includes installed packages without filtering musl. With both variants the total download grows by 82,740 bytes on amd64 and 85,829 on arm64. Confirm inclusion in each built archive.

## Bump scope and proof

1. Raise the direct SDK in `runtime/core/package.json` and `internal/daemon/pi-device-test/package.json`. Keep the scoped `pi-claude-bridge` overrides referencing the direct SDK. Regenerate both adjacent locks with `npm install --package-lock-only --ignore-scripts` in clean directories. Review versions, URLs and integrity for the SDK and all eight variants; reject a second SDK under the bridge.
2. Update the exact version in `internal/host/release_closure_linux.go` and its fixture `internal/host/release_closure_linux_test.go`. No artifact-lock SHA-256, profile, Ubuntu, Rust crate/licence, `CoreAgentTools` or browser lock changes. No SDK source patch. Keep the nine exact-once replacements in `runtime/core/bridge-patch.json` for bridge 0.13.3, including the 5.6 catalog fallback (`runtime/core/AGENTS.md`).
3. Prepare the fixture with `bash scripts/prepare-pi-test-deps.sh`. Run `node --test internal/daemon/pi-device-test/{bridge-tools,bridge-transcript,models}.test.mjs` for tool restrictions, transcript handling, models and native auth status. Run `go test ./internal/daemon -run 'TestClaude|TestBridgeProviderLimit'` for login, pinned SDK usage and limit reporting, and `go test ./internal/host -run 'TestReleaseClosure|TestReleaseNPMLockCPU|TestReleaseExecutableArchitecture'` for pin, nesting and architecture checks.
4. On each matching native host run `scripts/build-core-runtime.sh --target <linux-amd64|linux-arm64> <fresh-absolute-output>` to regenerate component, licence/notice, file and archive digests. Check `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`, then `runtime-release manifest` with same-target integrations (`docs/operations.md`, “Build and verify runtime archives”). Run the integrated clean gate per `TESTING.md`. These checks are for the bump; this research compared upstream artifacts, not rebuilt cores.

## Product reach and capabilities

`internal/daemon/claude_login_linux.go` runs native subscription login. `internal/daemon/subscription_usage_linux.go` and `claude_usage_helper.mjs` use the SDK and that binary for usage. `runtime/core/agent-bin/pi` and `internal/daemon/recap_linux.go` load the bridge for subscription turns and eligible recaps. The bridge patch controls child telemetry, WebSearch/WebFetch availability by turn mode, model limits and rate warnings consumed by `internal/daemon/provider_limit_linux.go`. Preserve Pi tool approval and keep native search off in text-only and per-call approval turns. Direct Anthropic API-key requests are separate.

Neither changelog nor the published API diff identifies a new capability to expose. Opus and Sonnet 5.6 were already in the 2.1.354 baseline. No separate product feature or browser contract change is proposed.
