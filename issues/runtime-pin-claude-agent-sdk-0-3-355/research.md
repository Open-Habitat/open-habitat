Verdict: safe-to-bump

## Installability and upstream delta

The [SDK release](https://github.com/anthropics/claude-agent-sdk-typescript/releases/tag/v0.3.355) tracks Claude Code 2.1.355; the [CLI release](https://github.com/anthropics/claude-code/releases/tag/v2.1.355) describes only reliability fixes. No breaking change identified. Comparing the 0.3.354 and 0.3.355 [npm tarballs](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk), the declaration files are byte-identical. The JS/MJS contents match as a set after normalizing generated chunk references and the SDK and CLI version strings. Manifests and native binaries change; the notes don't identify the individual native fixes.

Node >=18.14.0 is unchanged and met by 22.24.0 on both targets (`runtime/core/artifact-lock.json`). The same peers remain: `@anthropic-ai/sdk` >=0.93.0, `@modelcontextprotocol/sdk` ^1.29.0 and `zod` ^4.0.0. Only the eight existing optional platform pins advance. No new dependency, lifecycle script, native Node addon or compiler requirement. The native component is a prebuilt `claude` executable.

At 06:31 UTC on 2026-12-22, npm tagged 0.3.355 latest and next, about 45 minutes after publication (05:45:37 UTC). Very little field history: recheck latest and deprecation before landing. Across the SDK and eight optional packages, publisher and maintainer metadata and repository fields were stable (platform packages declare no repository). Verified both versions' registry signatures against [npm keys](https://registry.npmjs.org/-/npm/v1/keys) and the downloaded SDK and four Linux tarballs per version against signed SHA-512 integrity values. No candidate `dist.attestations` advertised: registry signatures do not establish build provenance.

No declared licence change. The SDK still points to README.md and the platform packages to LICENSE.md; the SDK README and licence and all four Linux licence files are unchanged. These remain proprietary under the linked [terms](https://code.claude.com/docs/en/legal-and-compliance). No npm bundled dependency list or separate new notices; normalized JS includes the same bundled code. The native packages supply no per-library inventory, so unchanged licence files cannot independently establish every embedded library's version or terms.

### Archive impact

Measured npm downloads in bytes from the linked registry records; unpacked sizes unchanged. These are inputs, not final `core.tar.gz` sizes.

| Package / target | 0.3.354 tgz | 0.3.355 tgz | Unpacked |
|---|---:|---:|---:|
| SDK, both | 1,716,473 | 1,716,941 | 5,737,753 |
| linux-amd64 [x64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64) | 165,696,366 | 165,695,752 | 326,362,365 |
| linux-amd64 [x64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64-musl) | 160,534,609 | 160,535,046 | 317,003,563 |
| linux-arm64 [arm64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64) | 170,237,572 | 170,239,466 | 350,546,077 |
| linux-arm64 [arm64-musl](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64-musl) | 165,020,073 | 165,019,503 | 341,866,107 |

Ubuntu uses the non-musl binary (`internal/daemon/claude_login_linux.go`). Budget for both variants of the target CPU: `runtime/core/package-lock.json` records OS and CPU but omits libc, and `scripts/core-runtime-build.py` inventories installed packages without filtering musl. Check the actual inventory on each native build. Including both variants the download delta is +291 bytes on amd64 and +1,792 on arm64.

## Mechanical bump and proof

1. Raise the direct SDK pin in `runtime/core/package.json` and `internal/daemon/pi-device-test/package.json`. Keep both scoped `pi-claude-bridge` overrides referencing the root SDK. Regenerate both sibling `package-lock.json` files with `npm install --package-lock-only --ignore-scripts` in clean directories. Review all eight optional records, URLs and integrity digests; reject a nested bridge SDK.
2. Update the exact SDK version in `internal/host/release_closure_linux.go` and its fixture in `internal/host/release_closure_linux_test.go`. No Node, Rust tool, crate/licence record, `CoreAgentTools`, profile artifact-lock SHA-256, browser lock or Ubuntu requirement changes. No SDK source patch. Keep the nine exact-once bridge replacements in `runtime/core/bridge-patch.json` against unchanged bridge 0.13.3, including the 5.6 catalog fallback introduced for CLI 2.1.354.
3. Run `scripts/prepare-pi-test-deps.sh`, then `node --test internal/daemon/pi-device-test/{bridge-tools,bridge-transcript,models}.test.mjs` and `go test ./internal/daemon -run 'TestClaude|TestBridgeProviderLimit'`. Check native auth status, pinned SDK usage, transcript handling, and that restricted turns suppress native web tools while Pi tools still pass approval. Run `go test ./internal/host -run 'TestReleaseClosure|TestReleaseNPMLockCPU|TestReleaseExecutableArchitecture'` for pin, nesting and target checks.
4. On matching native hosts rebuild core with `scripts/build-core-runtime.sh --target linux-amd64` or `--target linux-arm64` and a fresh absolute output directory. The builder runs script-free npm ci and regenerates notices, component/file records and archive digests. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` per target and verify the same-platform release with `runtime-release manifest` including integrations. See `TESTING.md`, `scripts/build-core-runtime.sh` and `docs/operations.md` (Build and verify runtime archives). These are bump checks, not results from this research.

## Product reach and capabilities

`internal/daemon/claude_login_linux.go` uses the native CLI for subscription authentication. `subscription_usage_linux.go` and `claude_usage_helper.mjs` use the SDK and that binary for usage. `runtime/core/agent-bin/pi` and `internal/daemon/recap_linux.go` load the bridge for subscription turns and eligible recaps. The bridge patch controls child telemetry, WebSearch/WebFetch by turn mode, model IDs and limits, warning delivery and reset timestamps consumed by `internal/daemon/provider_limit_linux.go`. This is not a change to the direct Anthropic API-key provider.

Neither release above announces a new capability, and the published types add none. No separate product proposal or browser contract change follows from this patch.
