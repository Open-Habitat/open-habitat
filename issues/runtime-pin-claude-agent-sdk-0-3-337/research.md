Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.337

Researched 2026-12-04, approximately 20:31–20:39 UTC, against product commit `8e09b24e75be22b2617d30bfcfbdcdd054024591`. This is a dependency assessment, not release qualification.

## Recommendation

Do not automate a top-level-only bump. **`pi-claude-bridge@0.12.0` depends on exactly SDK `0.3.321`.** A scratch copy of the core manifest and lock, changing only the direct SDK pin and running `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, resolved successfully but retained `0.3.321` beneath `node_modules/pi-claude-bridge/node_modules/`. The top level became `0.3.337`. Thus subscription conversations would still use the old SDK/native executable while Habitat's native sign-in and terminal executable selection would use the new one. It also duplicates the large native package. This is an observed dependency-resolution result, not a hypothetical semver concern. [P1, P3, U3]

Recommend a separately reviewed, bridge-scoped SDK override referencing the direct SDK dependency, with the same resolution in the device-test fixture, rather than silently accepting two SDK versions. Alternatively, assess a bridge release that itself adopts the candidate; that is a second dependency upgrade, not this bump. The choice and bridge compatibility need qualification before calling this safe-to-bump. No override, pin or lock was changed here.

## 1. Installability and supply chain

### Release identity and requirements

The npm packument reported both `latest` and `next` as `0.3.337`, with no deprecation on the candidate. It was published **2026-12-04 at 17:11:02 UTC**, about 3 hours 20 minutes before inspection; its GitHub release followed at 19:25:15 UTC. The pinned release was published 2026-11-09 at 19:03:36 UTC. This is a very young release, not evidence of field stability. The GitHub releases HTML initially lagged at `0.3.336`; the live registry and releases API confirmed `0.3.337`. Recheck tags before implementation. [U1, U2]

Both packages declare Node `>=18.14.0`, identical exports and identical peer requirements: `zod ^4.0.0`, `@anthropic-ai/sdk >=0.93.0`, and `@modelcontextprotocol/sdk ^1.29.0`. The actual core artifact lock pins **Node 22.23.5** for both targets, satisfying that declaration; the testing guide's development-tool version is not the shipped pin. Publisher `_nodeVersion` metadata is not the consumer engine requirement. [U1, P1]

The native binary advances from Claude Code `2.1.321` to `2.1.337`. Both downloaded x64 binaries ran `--version` successfully in a disposable, empty home. Both architectures remain glibc Linux ELF executables, not Node-ABI addons requiring compilation. ELF version inspection found maximum required GLIBC symbol version `2.26` on both architectures and both releases. The x64 shared-library requirements did not change. This supports Ubuntu 24.04 compatibility but does not replace a native arm64 launch or archive build. [U4; downloaded artifact inspection]

### Breaking and behavior changes

The published declarations were diffed directly, along with package metadata and README. The compiled JavaScript/native payload is not fully reconstructible from the public repository, so release notes and tarball inspection are complementary evidence, not proof of every internal behavior. [U1, U2, U4]

| Change in the interval | Product relevance |
| --- | --- |
| 0.3.327 rejects non-serializable launch options and non-array hook collections; SDK MCP servers inside agent definitions are deprecated and ignored. | Bridge uses ordinary option objects and top-level in-process MCP servers. Still exercise the real bridge options with the candidate, rather than only testing an SDK import. |
| 0.3.332 changes `setPermissionMode()` from a void result to `{ mode }` or `undefined`. | A source/type compatibility break for callers promising `Promise<void>`; no call found in the pinned bridge source. |
| 0.3.333 changes `mcpServersDelivery` default from argv to initialization. Custom Claude Code older than 2.1.326 needs explicit legacy delivery or an upgrade. | Bundled 2.1.337 matches. Bridge supports a user-selected `pathToClaudeCodeExecutable`; its compatibility is not established by the bundled binary. Qualify or document that supported override, without making legacy delivery a global workaround. |
| 0.3.325 stops implicit approval of sandboxed Bash unless explicitly enabled; 0.3.323 tightens failing permission checks; 0.3.328 checks rewritten shell commands on their own permissions. | Bridge provider mode uses `bypassPermissions` and forwards Pi tools through MCP; Habitat's own dispatch remains the authority for turn restrictions. Native Claude terminal use can observe upstream permission changes. |
| 0.3.337 makes unchecked auto-mode actions produce an error result and throw; human-origin text changes auto-mode context handling. | Bridge provider mode is not auto mode. Do not opt out globally, label synthetic input as human, or claim Habitat turn modes are Claude auto mode. |
| 0.3.334 moves many 1M-model auto-compaction defaults toward 400K. | Bridge explicitly sets `DISABLE_AUTO_COMPACT=1` because Pi owns compaction, so do not change Habitat's context policy for this SDK bump. Native terminal Claude is separate. |
| 0.3.335 changes Agent result content and PDF Read image lifetime; 0.3.337 changes rewind error wording. | Built-in Agent/Read are not enabled in the patched provider tool list. Native terminal workflows can observe them; callers must not depend on old prose or delayed PDF output-directory reads. |
| MCP reconnect/collision fixes in 0.3.330/334; interrupted-message replay in 0.3.337; resumed/forked history fixes across 0.3.323/326/333. | Relevant to bridge tool delivery, cancellation, resume and fork. The reconnect fix introduced in 0.3.326 was reverted in 0.3.327 and replaced later: assess the endpoint, not just an intermediate release. |

The tarball type diff also replaces the alpha built-in tool name `ProposeGoal` with `SetGoal`, adds hook types and extends message/result unions. Neither goal tool is in Habitat's patched built-in list. Registry version `0.3.324` exists, but its GitHub release-tag API returned 404 during research; no release-note claim is made for that version. [U1, U2, U4; U3 `src/index.ts`, `src/cc-child.ts`; P2]

### Integrity, publisher and licence signals

- Downloaded the parent package and the glibc x64/arm64 native packages at **both** versions. All six tarballs matched their registry SHA-512 integrity values. All supplied registry signatures on these six metadata records verified cryptographically using npm's public registry keys. The signing key ID was unchanged: `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. This authenticates registry metadata, not upstream source-to-binary reproducibility. [U1, U4, U5]
- The parent package's maintainer list, repository/homepage, and GitHub Actions trusted-publisher configuration ID were unchanged. No parent or examined native package declares install scripts. Parent peer requirements and the eight optional platform-package names are unchanged; optional versions advance together. The scratch lock added no unrelated dependencies. The builder already runs npm with scripts disabled. [U1, U3, U4, P2]
- No `dist.attestations` field was present in either parent or the four examined native metadata records. The candidate parent's npm attestation endpoint returned HTTP 404. **No provenance attestation was verified.** An OIDC trusted-publisher marker and registry signatures are not a substitute for one. This is also a limitation of the existing pin, not an observed new publisher discontinuity. [U1, U4, U5]
- The parent licence declaration remains `SEE LICENSE IN README.md`; the README's terms/data-use section is unchanged. The native `LICENSE.md` files are byte-identical across these versions and architectures and retain Anthropic's proprietary legal-agreement reference. They are not MIT. The only parent README change describes additional `/core` exports. [U4]
- The scratch resolution preserves unrelated locked dependencies and their licence records. However, the SDK root bundles peer code and the native executable bundles its own implementation/runtime; the four-file native tarballs contain no separate dependency SBOM or complete third-party notice inventory. **Unchanged outer licence text does not establish that every embedded dependency or its licence is unchanged.** Preserve all supplied notices and the existing legal qualification; this research is not a new redistribution-rights determination. Rust-tool crate records elsewhere in the archive do not describe the Claude binary. [U4, P2, P5]

### Architecture and size impact

Exact bytes from downloaded tarballs and registry unpacked-size metadata, excluding other dependencies and archive framing:

| Package | Compressed 0.3.321 → 0.3.337 | Unpacked 0.3.321 → 0.3.337 |
| --- | ---: | ---: |
| SDK parent, architecture-neutral | 1,507,185 → 1,585,874 | 5,182,471 → 5,353,644 |
| Linux x64 glibc | 159,254,839 → 196,161,342 | 341,910,621 → 428,307,509 |
| Linux arm64 glibc | 160,278,961 → 194,088,945 | 341,501,965 → 411,101,269 |

The parent expands from 21 to 31 files, chiefly a changed split-module layout. Each native package still has four files (`claude`, metadata, README and licence). Matching `os`, `cpu` and `libc` optional packages supply the prebuilt binary; no new install-time per-target downloader or compiler script appears. Linux-amd64 uses `linux-x64`, linux-arm64 uses `linux-arm64`; Ubuntu does not use the musl variants. [U1, U4]

With a single resolved SDK, the combined parent/native unpacked growth is approximately **86.6 MB on amd64** and **69.8 MB on arm64**. A naive direct-pin bump additionally retains the old approximately 347 MB parent/native pair beneath the bridge. Final `core.tar.gz` size must be measured by rebuilding each target: npm tarball sizes are not additive predictions of the final gzip archive. [Scratch resolution; U4; P2]

## 2. Required bump work and proof

Sources: core manifest/lock [P1], builder and source patch [P2], release closure rules [P4], and archive/testing requirements [P5].

1. Resolve the bridge dependency decision first. Raise `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with scripts disabled. Inspect all platform optional entries, integrity values, and nested paths; assert that the bridge resolves the intended SDK and executable, not merely that the root package version is correct.
2. Align `internal/daemon/pi-device-test/package.json` and its lock with that decision. Today it depends on bridge 0.12.0 and therefore SDK 0.3.321; a passing unchanged fixture would not test the candidate. Retain the release's exact source patch and verify its single match. Inspection of the published 0.12.0 bridge found exactly one match; SDK alone does not alter that bridge source.
3. Update the accepted SDK version in `internal/host/release_closure_linux.go` and its fixture in `release_closure_linux_test.go`. These are exact checks, not ranges. Check that the release closure contains the intended single SDK/native family.
4. **No SDK SHA-256 entry exists in `runtime/core/artifact-lock.json`.** npm owns SDK tarball integrity. Leave Node/tool artifact SHA-256s, Rust Cargo/crate/licence records, `browser-lock.json`, browser-profile pins and Ubuntu requirements unchanged for an SDK-only change. Do not regenerate unrelated records to create a cosmetic diff.
5. Rebuild core on native linux-amd64 and linux-arm64 builders. `core-runtime-build.py` retains package files/notices and regenerates file/component SHA-256s, licence-file membership, archive digest/size and `artifact.json`. Regenerate the release manifest against those new bytes. Neither old core archives nor old manifest digests qualify the changed pin. Preserve the parent README even though the generic npm licence fallback can identify its package metadata as the licence record.

Focused implementation evidence:

- Run the aligned `internal/daemon/pi-device-test/bridge-tools.test.mjs` and turn-mode fixtures against candidate resolution: owner tool execution once, participant/text-only refusal, and WebSearch/WebFetch disabled for restricted turns. Exercise initialization delivery with the actual candidate, not an old nested SDK. `process-extension.mjs` remains the turn-policy implementation.
- Run focused daemon tests through `scripts/test-focused.sh --area go --go-package ./internal/daemon`, covering Claude login/onboarding, agent PATH selection, Pi RPC/error handling, and bridge background/title/recap behavior. Add a candidate-native startup/control-protocol smoke in a synthetic home; authentication/model-service tests require separate controlled qualification.
- Run `scripts/test-profile-runtime-build.py` and focused host tests (`scripts/test-focused.sh --area go --go-package ./internal/host`), including `TestReleaseClosure`, executable architecture and npm lock CPU checks. On each real built target use `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` with the documented prerequisites.
- Build each core with `scripts/build-core-runtime.sh --target linux-amd64|linux-arm64 <fresh-output>` on a corresponding native builder, then verify the complete core/integrations manifest with `runtime-release` as documented. A synthetic closure test alone cannot prove a native archive works. The normal integrated release gate follows; this research did not run it.

## 3. Product features touched

| Feature | Code paths and dependency route |
| --- | --- |
| Subscription-backed Claude conversations, streaming, cancellation, resume/fork and served Pi tools | `internal/daemon/pi_device_linux.go` loads `pi-claude-bridge/src/index.ts`; upstream bridge `src/index.ts`, `src/mcp-server.ts`, `src/query-process.ts` call the SDK. `internal/daemon/pi_rpc_linux.go` handles the Pi-facing stream. |
| Built-in web search/fetch and participant/approval restrictions | `runtime/core/bridge-patch.json`, `scripts/core-runtime-build.py`, `internal/daemon/process-extension.mjs`, `internal/daemon/pi-device-test/bridge-tools.test.mjs`. Built-in web tools bypass Pi dispatch, so gating must remain intact. |
| Claude sign-in, status, onboarding and native Claude in terminals | `internal/daemon/claude_login_linux.go`, `claude_onboarding_linux.go`, `agent_path_linux.go` select the top-level architecture-specific executable. This is why a nested old bridge SDK is a meaningful split. |
| Background recaps and conversation titles when Claude bridge is selected | `internal/daemon/recap-extension.mjs`, `title-helper.mjs`, `title_linux.go`, and bridge/background model tests in `pi-device-test/`. |
| Runtime supply and installation acceptance | `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`, `internal/host/release_closure_linux.go`. |

These are SDK/bridge and native-executable changes, not a replacement of Pi's native history or a direct change to non-bridge model providers. [P2, P3, P4; U3]

## 4. New capabilities — proposals, not bump scope

- **Better startup explanations:** upstream now distinguishes invalid settings, terms acceptance, missing resume targets and managed-policy failures. Bridge would need to preserve structured SDK reasons through Pi errors; the daemon and browser would need safe, actionable reason mapping rather than raw provider diagnostics. [U2 releases 0.3.325, 330, 331, 334; P3]
- **Richer progress and interruption status:** hook heartbeats, tool-progress descriptions, task duration, unfinished-at-resume reasons and the `Interrupt` hook could improve long-turn/cancellation feedback. Bridge must normalize these into existing Pi events; only add product contract/UI fields where existing events cannot carry them. Do not expose native filesystem paths from notifications by default. [U2 releases 0.3.323, 333–337]
- **Claude-native session archiving:** `archiveSession`/`unarchiveSession` and `archived` metadata now exist, but act on Claude-local session metadata, not Pi's authoritative histories. Use only if an explicit native-Claude session feature needs it; do not make a parallel Habitat archive registry as part of this dependency update. [U2 release 0.3.325; U4 declarations; root `AGENTS.md`]
- **Permission/policy integration:** `matchDeniedModels`, policy-load diagnostics, `PreSkillShellCommand`, and finer permission classifications could support a future richer Claude-native policy surface. That would need a separate authority/security design and turn-mode tests, not an automatic switch away from Pi dispatch or into Claude auto mode. [U2 releases 0.3.323, 332, 336; P2]

## Evidence and limits

Completed: live registry/release retrieval; six tarball integrity checks; registry-signature verification; metadata/README/native-licence comparisons; declaration diff; native architecture/GLIBC inspection; x64 version smoke for both versions; isolated lock-resolution reproduction; source-patch match count; product-path review. No credentials or real conversations were used. No native arm64 execution, complete core archive, candidate bridge turn, provider authentication, exhaustive bundled-code audit or provenance attestation was verified.

Report-only validation: `git diff --check` and `python3 scripts/validate-project-view.py`. No issue metadata, product source, pin or lock is changed by this report.

## Sources

Upstream primary sources, retrieved 2026-12-04:

- **U1:** npm registry package metadata and publication times: `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk`; immutable-version metadata at the same path suffixed `/0.3.321` and `/0.3.337`.
- **U2:** official GitHub release bodies: `https://api.github.com/repos/anthropics/claude-agent-sdk-typescript/releases?per_page=30`; individual releases at `https://github.com/anthropics/claude-agent-sdk-typescript/releases/tag/v0.3.337` (substitute the cited version). The 0.3.324 tag endpoint returned 404.
- **U3:** published bridge metadata and tarball: `https://registry.npmjs.org/pi-claude-bridge/0.12.0` and `https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz`; inspect `package.json` and `src/`.
- **U4:** actual npm tarballs named by each version's `dist.tarball`, parent example `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.337.tgz`; native metadata at `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk-linux-x64/0.3.337` and the corresponding `linux-arm64` endpoint, also fetched at 0.3.321. Sources for byte sizes, package inventories, README/licence text, exported types and ELF inspection.
- **U5:** npm registry verification keys: `https://registry.npmjs.org/-/npm/v1/keys`; candidate attestation probe: `https://registry.npmjs.org/-/npm/v1/attestations/@anthropic-ai%2fclaude-agent-sdk@0.3.337` (HTTP 404).

Product sources at the inspected commit:

- **P1:** `runtime/core/package.json`, `runtime/core/package-lock.json`, `runtime/core/artifact-lock.json`.
- **P2:** `runtime/core/AGENTS.md`, `runtime/core/bridge-patch.json`, `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`, `internal/daemon/process-extension.mjs`.
- **P3:** `internal/daemon/pi_device_linux.go`, `claude_login_linux.go`, `claude_onboarding_linux.go`, `agent_path_linux.go`, `pi_rpc_linux.go`; `internal/daemon/pi-device-test/package.json`, its lock and `bridge-tools.test.mjs`.
- **P4:** `internal/host/release_closure_linux.go`, `internal/host/release_closure_linux_test.go`.
- **P5:** `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”; `runtime/profiles/AGENTS.md`.
