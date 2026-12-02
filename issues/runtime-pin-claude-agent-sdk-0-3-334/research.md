Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.334

Assessed 2026-12-02 against product commit `1794342a5b5c785363c52f095eede92658b9c0f4`. No runtime inputs were changed.

## Recommendation

Do not automate a root pin-only bump. The shipped `pi-claude-bridge@0.12.0` requires **exactly SDK 0.3.321**. A scratch npm resolution with the bridge unchanged and root SDK 0.3.334 installs both versions: the bridge still imports its nested 0.3.321. This would enlarge the archive without updating the SDK serving conversations. The device-test fixture independently retains the old SDK too. [P1, U4, E1]

Recommend a narrowly scoped follow-up that explicitly overrides the bridge's SDK to the root pin, aligns the device fixture, and verifies the actual bridge-resolved version and MCP transport. Alternatively take a separately qualified bridge release that declares the candidate. Do not silently include a bridge upgrade in this bump. This dependency-resolution decision, not an observed upstream regression, is the reason for `needs-work`. [P1, U4, E1]

## 1. Installability and upstream changes

### Runtime and compatibility

The package keeps Node `>=18.14.0`; core pins **22.23.5**, which satisfies it. The main package has no lifecycle scripts or ordinary dependencies. Its eight exact-version optional platform packages and peer ranges are unchanged in shape: `zod ^4.0.0`, `@anthropic-ai/sdk >=0.93.0`, and `@modelcontextprotocol/sdk ^1.29.0`. Both required glibc Linux packages exist. The SDK's `/core` types still require TypeScript 5+, but the bridge imports the root entry. [U1, U2, U4, P1]

Relevant compatibility changes across all thirteen increments, rather than only the last release:

- 0.3.327 rejects nonserializable options and malformed hook arrays, and deprecates agent-local SDK MCP servers; 0.3.330 rejects malformed JSON settings strings.
- 0.3.332 changes `setPermissionMode()`'s return type; 0.3.333 changes external MCP configuration delivery to initialization, requiring Claude Code 2.1.326+ or explicit legacy delivery.
- 0.3.325 tightens sandbox auto-approval and permissions; 0.3.334 lowers some 1M-model auto-compaction defaults. [U3]

The published endpoint diff corroborates these changes: `sdk.mjs` adds serialization/hook validation and initialize-delivery diagnostics; `sdk.d.ts` adds `mcpServersDelivery` and changes the permission-mode result. It also replaces builtin `ProposeGoal` with `SetGoal`. The package gains nine files (21 → 30), chiefly split `core-*.mjs` chunks; export entry points and peer requirements remain unchanged. This was an artifact diff, not a reconstruction of proprietary Claude Code source. [U2, E2]

The bridge's provider query supplies ordinary object settings and a top-level **in-process** MCP server, not deprecated agent-local servers. It does not call `setPermissionMode()`, and its child environment disables Claude Code auto-compaction because Pi owns compaction. These facts reduce the apparent compatibility impact, but do not establish candidate compatibility until the bridge actually resolves the candidate. Its native configuration also permits `provider.pathToClaudeCodeExecutable`; qualify that override separately if external stdio/HTTP/SSE servers or older executables are supported. The bundled candidate is Claude Code **2.1.334**, so it satisfies the new transport requirement. [U2, U4]

MCP fixes in the interval address reconnect result routing and request-id collisions; the intermediate string-id change was reverted, so assess the final numeric-id implementation, including larger ids, rather than adapting to 0.3.326 alone. This is especially relevant to the bridge's custom JSON-RPC endpoint. [U3, U4]

### Licence and supply chain

All six inspected package archives (root, glibc x64 and glibc arm64 at both versions) have byte-identical `LICENSE.md`, SHA-256 `8ce94b9478bb9868f9641f818e06cd722fbe55d4c22e2d2ed11971b20146173a`. The root's declaration remains `SEE LICENSE IN README.md`; the supplied licence retains Anthropic's rights and refers to its legal agreements. README changes describe added APIs, not replacement licence text. This is **not MIT** and does not establish a new redistribution grant. [U1, U2, E2]

No new declared dependency family or install script appeared. The root entry bundles dependency implementations, whereas `/core` imports peers; minified JavaScript and native binaries changed. The inspected packages do not provide a separate complete bundled-dependency SBOM/licence inventory, so unchanged outer licence text and peer ranges are not proof that every embedded dependency or externally linked legal term is unchanged. Retain all supplied licences/notices and preserve the existing release qualification boundary; no exhaustive binary dependency or legal-terms audit is claimed here. [U2, P2]

Registry observations at assessment time: [U1, U5, E2]

- Candidate published **2026-12-01 18:58:37.516 UTC**, approximately 25 hours old; baseline published November 9. Both `latest` and `next` resolve to 0.3.334. Neither inspected version has a deprecation marker. Candidate was not superseded at this check; recheck before implementation.
- Maintainer arrays, repository URL and trusted-publisher identity/configuration are identical between the two root version records. Publishing identifies GitHub Actions OIDC. No maintainer names or contact data need copying into the report.
- SHA-512 tarball integrity matched for all six downloads. Both ECDSA registry signatures on each of the six records verified with the npm registry's published key, id `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`.
- All six metadata records omit `dist.attestations`; the candidate root's npm attestation endpoint returned HTTP 404. Therefore **no provenance attestation was available**, despite the trusted-publisher metadata. Registry signatures authenticate registry package records, not a source-to-build provenance chain. Absence is shared with the baseline, not evidence of a newly compromised release.

### Both archive targets

Measured bytes from integrity-verified registry tarballs; unpacked sizes from registry metadata, not final Habitat archive sizes: [U1, U2, E2]

| Package | Compressed 0.3.321 → 0.3.334 | Unpacked 0.3.321 → 0.3.334 |
| --- | ---: | ---: |
| Shared SDK | 1,507,185 → 1,562,107 | 5,182,471 → 5,270,491 |
| Linux x64 glibc | 159,254,839 → 191,942,119 | 341,910,621 → 417,154,181 |
| Linux arm64 glibc | 160,278,961 → 189,789,906 | 341,501,965 → 400,025,765 |

Each Linux platform tarball has four files: package metadata, README, licence and the native `claude` executable. ELF inspection identifies x86-64 and AArch64 respectively, with their glibc loaders; these are executables, not new Node ABI addons. The arm64 candidate executed `--version` successfully in a disposable home and reported 2.1.334. The amd64 version probe could not execute on the available arm64 environment; native amd64 acceptance remains untested. [U2, E2]

The native binary increase is substantial: about 75.2 MB unpacked on amd64 and 58.5 MB on arm64, before the shared SDK. Npm selects the matching glibc optional package in each native Ubuntu builder; musl, macOS and Windows records remain in the portable lock but are not the intended Ubuntu payload. The simple root-only bump also retains the old bridge-local SDK/platform binary, so its growth would be much larger than these replacement deltas. There is no new postinstall downloader to permit: keep `npm ci --ignore-scripts`. [P1, P2, E1]

## 2. Product work required for a real bump

1. **Resolve the actual consumer.** Decide on the explicit bridge SDK override, then regenerate `runtime/core/package-lock.json` from the exact candidate pin with scripts disabled. Inspect the root and every nested SDK/platform record. Add an assertion that resolving the SDK from the bridge's location yields 0.3.334, not merely that the root package has that version. Align `internal/daemon/pi-device-test/package.json` and its lock with that same decision; otherwise passing device tests still exercise 0.3.321. [P1, U4, E1]
2. **Verifier constants.** Update the SDK entry in `internal/host/release_closure_linux.go` and the synthetic fixture in `internal/host/release_closure_linux_test.go`. These currently require 0.3.321. Do not change unrelated `CoreAgentTools` pins. [P3]
3. **Carry the existing patch.** `runtime/core/bridge-patch.json` enables only WebSearch/WebFetch when the companion permits web tools. `scripts/core-runtime-build.py:patch_bridge` requires exactly one match. It patches bridge source, not the SDK, so an SDK-only replacement should not require a patch edit. Verify it still applies and preserves text-only/per-call-approval restrictions; provider tools bypass ordinary Pi dispatch. [P2, P4]
4. **Regenerate archive output, not unrelated source locks.** Build fresh core archives for each target, including component/file SHA-256 records, archive size/digest and copied upstream licences; regenerate `artifact.json` and the release manifest. SDK tarball digests belong to the npm lock. `runtime/core/artifact-lock.json` holds Node and Rust tools, not SDK tarballs, so no SDK-driven edit to its SHA-256s or crate records is needed. Browser lock, browser-profile Playwright wheel, Ubuntu requirements, Go-tool notices and web lock do not change merely because this SDK changes. The builder copies the new npm files and retained licences into its inventory. [P1, P2, P3]

Focused evidence required in the implementation follow-up: [P2–P5]

- Script-disabled npm resolution/install, with the bridge-relative version assertion above and no stale nested SDK.
- `node --test internal/daemon/pi-device-test/bridge-tools.test.mjs internal/daemon/pi-device-test/bridge-transcript.test.mjs internal/daemon/pi-device-test/turn-modes.test.mjs` against the **updated fixture**. The first uses a synthetic Claude executable; it proves SDK↔bridge MCP dispatch and web-tool restrictions, not a real provider response.
- Exercise candidate initialization, custom-tool result correlation (including overlapping calls), cancellation and resume with the bundled native Claude executable in a synthetic environment. Preserve the existing Pi turn-mode boundary. Check an explicitly supported executable override separately, rather than assuming the fake CLI qualifies it.
- `python3 scripts/test-profile-runtime-build.py`; focused host tests for `TestReleaseClosure`, `TestReleasePlatformPackages`, `TestReleaseExecutableArchitecture`, `TestReleaseNPMLockCPU` and `TestHostReleasePlatform`. Use the focused Go wrapper's prerequisites where needed.
- Native `scripts/build-core-runtime.sh --target linux-amd64 OUTPUT` and `--target linux-arm64 OUTPUT` on matching builders; `OH_CORE_ARTIFACT_DIR=OUTPUT go test ./internal/host -run TestReleaseClosureBuiltCore` for each output, followed by complete manifest/closure verification with integrations as described in operations. Full runtime and mapped-user/provider qualification remain separate from package inspection.

## 3. Product features touched

The SDK is consumed through the shipped bridge, not through a browser SDK integration. [P1, U4]

| Feature | Product paths and relevant boundary |
| --- | --- |
| Claude-subscription conversation turns, streaming, tools and cancellation | `internal/daemon/pi_device_linux.go` loads the bridge; upstream `pi-claude-bridge/src/index.ts`, `query-process.ts` and `mcp-server.ts` construct SDK queries and serve Pi tools. |
| Text-only and approval-controlled turns; native web search/fetch | `internal/daemon/process-extension.mjs`, `runtime/core/bridge-patch.json`, `internal/daemon/pi-device-test/bridge-tools.test.mjs` and `turn-modes.test.mjs`. |
| Conversation resume/import and transcript continuity | Bridge session handling, `internal/daemon/pi-device-test/bridge-transcript.test.mjs`, and daemon Pi RPC handling in `internal/daemon/pi_rpc_linux.go`. |
| Claude model selection and credentials | `internal/daemon/pi_models_linux.go`, `pi_credentials_linux.go` and native bridge configuration; the product must not replace people's provider configuration during the bump. |
| Automatic conversation titles | `internal/daemon/title_linux.go` and `title-helper.mjs` load the shipped bridge; title fallback tests do not alone prove candidate SDK operation. |
| Shipping/installing runtime bytes | `scripts/core-runtime-build.py` and `internal/host/release_closure_linux.go`. |

## 4. New capabilities — proposals, not bump scope

These are optional conductor follow-ups, not reasons to extend the pin change. The APIs/types are present in the candidate artifact diff. [U2, E2]

- **Better actionable startup diagnostics.** Candidate result types distinguish terms awaiting acceptance and missing resume targets; informational events identify invalid settings or unloaded managed hooks. A bridge follow-up could propagate structured reasons into the daemon's existing failure reporting, with synthetic refusal tests and no transcript/path leakage. Do not accept terms automatically.
- **More informative long-running work.** Hook/tool progress and task-duration fields could improve status reporting, but require bridge event translation and distinguishing Claude tasks from Pi/Taskfleet activity; absence of a matching Pi tool id must be valid.
- **Native Claude session archive/unarchive.** New APIs mark Claude transcripts without deleting them. Habitat's authoritative conversation history is Pi's; do not wire these APIs directly to Habitat archive controls or introduce another session registry. Support would require an explicit native-Claude-session use case and ownership decision.
- **Policy-aware model visibility.** `matchDeniedModels()` and policy-load information could explain unavailable Claude models, but the matcher is alpha and advisory, not an authorization mechanism. A proposal would need bridge exposure and model-catalog tests while leaving enforcement to the native provider.

## 5. Evidence and limits

**E1 — dependency reproduction:** In fresh scratch, `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` with only root SDK 0.3.334 and bridge 0.12.0 produced both `node_modules/@anthropic-ai/claude-agent-sdk` at 0.3.334 and `node_modules/pi-claude-bridge/node_modules/@anthropic-ai/claude-agent-sdk` at 0.3.321. This corroborates the exact bridge dependency already present in both product locks. It is not a full core build.

**E2 — upstream inspection:** Downloaded metadata and six tarballs with bounded network calls, verified all tarball SHA-512s and registry ECDSA signatures, compared package manifests/README/licences, inspected endpoint declaration and executable-bundle differences, checked both ELF architectures, and ran the arm64 native version probe. No model calls, live credentials, installation changes or repository dependency updates were made. Full candidate builds, device suites, provider behavior and an embedded-dependency audit were not run.

Report-only validation: `git diff --check` passed. `python3 scripts/validate-project-view.py` failed on two existing missing-link targets in the unchanged `issues/cross-workspace-file-links/result.md` (`~/.profile` and `/help`), and reported no error in this report. Those unrelated files were left untouched. Implementation checks above remain required, not claimed passes.

## Sources

Upstream sources were retrieved on 2026-12-02. URLs are exact retrieval locations; versioned tarballs are identified by their registry integrity records.

- **U1 — npm registry metadata:** `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk` (version objects, times and tags); platform version records at `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64/0.3.334` and `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64/0.3.334`, also fetched with `0.3.321`.
- **U2 — published artifact comparison:** `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.334.tgz` and the corresponding `0.3.321.tgz`; platform tarballs from each U1 `dist.tarball`. Compared `package.json`, `README.md`, `LICENSE.md`, `sdk.d.ts`, `sdk-tools.d.ts`, `sdk.mjs`, entry-point/chunk lists and platform files. Candidate root integrity: `sha512-UfSIpsNBCW4f0/Fs4ibHrPGXEtV3IBjBlovWixYglr2I6l6VT3dl/5Dhz4Kb2xcslLTuSfgmoZf8tkV3UzC34Q==`.
- **U3 — upstream changelog:** `https://raw.githubusercontent.com/anthropics/claude-agent-sdk-typescript/main/CHANGELOG.md`, sections 0.3.322 through 0.3.334; mutable, cross-checked against U2.
- **U4 — bridge consumer source:** `https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz`, especially `package.json`, `src/index.ts`, `src/mcp-server.ts`, `src/cc-child.ts` and `src/config.ts`.
- **U5 — registry verification material:** `https://registry.npmjs.org/-/npm/v1/keys`; `https://registry.npmjs.org/-/npm/v1/attestations/@anthropic-ai%2fclaude-agent-sdk@0.3.334` (404).
- **P1 — checked-in dependency inputs:** `runtime/core/package.json`, `runtime/core/package-lock.json`, `runtime/core/artifact-lock.json`, `internal/daemon/pi-device-test/package.json`, `internal/daemon/pi-device-test/package-lock.json` at the assessment commit.
- **P2 — build and release rules:** `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `docs/operations.md` (Build and verify runtime archives).
- **P3 — independent closure verifier:** `internal/host/release_closure_linux.go` and `internal/host/release_closure_linux_test.go`.
- **P4 — tool boundary and fixtures:** `runtime/core/bridge-patch.json`, `internal/daemon/process-extension.mjs`, `internal/daemon/pi-device-test/{bridge-tools,bridge-transcript,turn-modes}.test.mjs` and `fixtures/turn-modes/fake-claude.mjs`.
- **P5 — qualification scope:** `TESTING.md`; product feature paths listed in section 3.
