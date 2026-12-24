Verdict: safe-to-bump

The 0.3.354 → 0.3.358 change replaces the SDK bundles and Claude Code
2.1.354 → 2.1.358. No published breaking change or change to the interfaces
Habitat consumes was found. Raise the core and test pins together and rebuild
both native cores. This is a package comparison, not a passing build or login test.

## Installability and supply chain

The [SDK changelog](https://github.com/anthropics/claude-agent-sdk-typescript/blob/v0.3.358/CHANGELOG.md)
records only Claude Code parity for .355 through .358. The corresponding
[CLI notes](https://github.com/anthropics/claude-code/blob/v2.1.358/CHANGELOG.md)
give unspecified reliability fixes for .355–.357 and a Windows Git Bash
auto-mode change for .358. Neither describes a Linux migration. Comparing the
published [old SDK](https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/0.3.354)
and [new SDK](https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/0.3.358)
tarballs, all declarations are byte-identical. JS bundles, chunk names and
binary manifests changed; exports, peer ranges and engine did not. Node
22.24.0 (`runtime/core/artifact-lock.json`) satisfies `>=18.14.0`. The core
lock already supplies `@anthropic-ai/sdk` 0.129.0, MCP SDK 1.32.1 and Zod
4.6.7. The same eight optional platform packages advance in lockstep; no new
dependency, npm bundled package, lifecycle script or native addon appeared.

At 06:16 UTC on 2026-12-24 the [npm record](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk)
showed .358 as `latest`, published 03:48:44 UTC (about 2½ hours old), not
deprecated. Short exposure is the main residual uncertainty. For the SDK and
both Linux glibc packages, maintainer lists and repository fields were stable
between endpoints. Both registry signatures per version verified against the
[same npm key](https://registry.npmjs.org/-/npm/v1/keys) over `name@version:integrity`
for .354–.358. All six endpoint tarballs matched SHA-512 SRI; both .358 ELF
SHA-256s matched the SDK's `manifest.json`. These are consistency checks, not
independent build provenance: no `dist.attestations` on those records and npm's
attestation endpoints returned 404 for all three candidate packages.

The SDK still declares `SEE LICENSE IN README.md`, native packages `SEE LICENSE
IN LICENSE.md`. All six `LICENSE.md` files are identical and point to
[Anthropic's legal terms](https://code.claude.com/docs/en/legal-and-compliance);
the corresponding READMEs are unchanged. No new separate dependency notices,
vendored npm tree or licence change is visible. The tarballs do not supply a
complete licence inventory for code compiled into the CLI or bundled JS;
this comparison cannot certify those internals or grant redistribution rights.

### Native archive impact

Measured bytes from npm tarballs and `dist.unpackedSize` (old → new):

| Package | Download | Unpacked |
| --- | ---: | ---: |
| Common SDK | 1,716,473 → 1,717,265 | 5,737,753 → 5,737,753 |
| [linux-amd64: linux-x64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64) | 165,696,366 → 165,747,352 | 326,362,365 → 326,460,669 |
| [linux-arm64: linux-arm64](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64) | 170,237,572 → 170,289,350 | 350,546,077 → 350,677,149 |

Each Ubuntu build needs the common SDK and its own glibc `claude` executable,
not musl or the other CPU. `file` and `readelf` confirmed x86-64 and AArch64,
unchanged dynamic dependencies and highest referenced GLIBC version 2.26 on
both. Installed package growth is 96 KiB and 128 KiB respectively, not a
prediction of compressed core size. See `scripts/build-core-runtime.sh` and
`internal/host/release_closure_linux.go` for native npm selection and verification.

## Bump and proof

1. In `runtime/core/` and `internal/daemon/pi-device-test/`, change the direct
   `package.json` pin and regenerate each `package-lock.json` with
   `npm install --package-lock-only --ignore-scripts` in clean directories.
   Review resolved URLs and integrity for the SDK and all eight variants.
   Retain the scoped override: `pi-claude-bridge` 0.13.3 requests 0.3.321.
   A nested SDK would split bridge turns from sign-in. Advance the exact SDK
   check and fixture in `internal/host/release_closure_linux{,_test}.go`.
2. No SDK source patch. Keep `runtime/core/bridge-patch.json` applying exactly
   once (traffic controls, turn-gated WebSearch/WebFetch, usage warnings and
   reset times, model catalog). The 2.1.354 references there and in
   `claude_login_linux.go` document behavior, not version gates. No Node or
   Rust artifact-lock SHA-256, Cargo/licence record, `CoreAgentTools`, Ubuntu,
   optional profile, integrations or browser lock change. The npm lock owns
   these downloads. `scripts/core-runtime-build.py` regenerates file hashes,
   component and licence records from installed packages; retain LICENSE and
   README files. Generate fresh archive digests and release manifest.
3. Per `TESTING.md`, run `scripts/test-focused.sh --area go --go-package`
   separately for `./internal/daemon` and `./internal/host` (login, usage,
   single SDK, platform and closure), plus `scripts/test-focused.sh --area contracts`.
   With the prepared fixture, run `node --test internal/daemon/pi-device-test/{models,bridge-tools,bridge-transcript,turn-modes}.test.mjs`
   for native synthetic status, model selection, transcript paths and restricted
   tool dispatch. The fake CLI cases do not prove live provider behavior.
4. On each matching native CPU run `scripts/build-core-runtime.sh --target TARGET OUT`
   with a fresh absolute output directory, then `OH_CORE_ARTIFACT_DIR="$OUT" go test ./internal/host -run TestReleaseClosureBuiltCore`.
   Check the packaged `claude --version` reports 2.1.358 in a synthetic home.
   Pair with same-target integrations and run `runtime-release manifest` as in
   [Build and verify runtime archives](../../docs/operations.md#build-and-verify-runtime-archives-development-releases).
   This checks the actual closure rather than just the lock.

## Product reach and capabilities

- `internal/daemon/claude_login_linux.go` uses the native CLI for subscription
  sign-in and status; `agent_path_linux.go` makes it the fallback for Claude
  Code workers and shell commands, behind an existing personal installation.
- `internal/daemon/subscription_usage_linux.go` and `claude_usage_helper.mjs`
  use the SDK and that executable for usage reads. The patched bridge runs
  subscription conversations, including model selection, tools, web access and
  rate-limit events. `internal/daemon/process-extension.mjs` handles turn
  restrictions and transcript tracking. This does not upgrade the separate
  Anthropic API-key client.
- **No new Linux capability to propose.** The only named new behavior in the
  CLI notes concerns Windows shell handling. Neither target runs it, and the
  SDK declaration diff offers no new interface to expose. The 5.6 model launch
  was already in the baseline; no new model rows or browser controls belong here.
