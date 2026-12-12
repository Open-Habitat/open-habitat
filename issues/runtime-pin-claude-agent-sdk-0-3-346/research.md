Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.346

Research date: 2026-12-12. Product source inspected: `7ebfd11a421123f806d552faca0cf16d67a5458a`.

**Do not automate this as a root pin-only bump.** `pi-claude-bridge@0.12.0` depends on exactly SDK `0.3.321`. A scratch lock regeneration with only Habitat's direct SDK pin raised produced a nested old SDK and its eight platform packages beneath the bridge. The bridge would continue importing the old SDK, while Habitat's sign-in and agent PATH use the new root native Claude binary. This splits the runtime and retains two large native distributions. Coordinate the bridge dependency first; prefer an upstream bridge release that declares the intended SDK, or explicitly approve and test an override. This report does not select or implement either. [P1, P2, U3]

## 1. Installability, compatibility and supply chain

### Published package and runtime requirements

Registry `latest` and `next` both resolve to `0.3.346` at inspection; no deprecation field was present. The candidate was published **2026-12-11 18:48:29.482 UTC**, the previous pin on **2026-11-09 19:03:36.409 UTC**. It is a roughly one-day-old release, not a long-observed stable deployment. Its bundled Claude Code version is `2.1.346` versus `2.1.321`. [U1]

The Node engine remains `>=18.14.0`, compatible with the **22.23.5** actually pinned in `runtime/core/artifact-lock.json`. The TypeScript declarations still require TypeScript 5.0+ according to the package README. The npm publisher's Node 24 version is build metadata, not a new consumer engine requirement. [U1, U4, P1]

No ordinary dependencies or install lifecycle scripts were added to the SDK package. Peer ranges are unchanged: `@anthropic-ai/sdk >=0.93.0`, `@modelcontextprotocol/sdk ^1.29.0`, `zod ^4.0.0`. All eight existing optional native packages move in lockstep; there are no new platform names. The exports gain `/testing`; bundled JavaScript chunk layout changes from four named core chunks to fourteen. That is shipped bundled code, not ten new npm dependencies. [U1, U4]

### Breaking and behavior changes across the interval

The full available release-note interval, not just 0.3.346, was inspected. Important compatibility points are: [U2, U4]

- **0.3.327:** non-serializable launch options now fail; hook values and matcher hooks must be arrays. Agent-local in-process SDK MCP servers are deprecated and ignored; top-level servers remain supported.
- **0.3.330:** invalid JSON strings supplied as settings now fail immediately.
- **0.3.332:** `setPermissionMode()` no longer has a `Promise<void>` return contract; it can return the effective mode.
- **0.3.333:** MCP configuration delivery defaults to initialization, requiring Claude Code 2.1.326+ for external stdio/HTTP/SSE servers. An explicitly configured older executable needs updating or `mcpServersDelivery: 'argv'`.
- **0.3.345–346:** unset settings delivery is deprecated but has not yet changed default. Assistant/compaction entries in prompt streams are deprecated; control messages now end the query with `TypeError`, while environment-update entries are skipped with a warning. A prompt stream is not a general control channel.
- **0.3.325, 337, 340, 345–346:** sandbox auto-approval and precedence become stricter; unchecked auto-mode actions can fail the run; `acceptEdits` no longer automatically permits `mv`. These matter to standalone Claude workers and customized settings, even if not selected by the bridge.
- **0.3.334:** default Claude auto-compaction can move near 400K for current 1M models. **0.3.335:** PDF images must be consumed from tool results or a synchronous post-tool hook, not a later temporary-directory read; Agent result text no longer starts with its tool-call list.
- Init/plugin errors and startup-failure variants expand; settings and managed-plugin warnings become more visible. Tool-progress hooks can name no actual parent tool call. Command ordering changes. The declaration diff also changes the built-in tool-name tuple from `ProposeGoal` to `SetGoal` and removes unused ClaudeDesign tool input/output types; do not assume every union is unchanged.
- MCP reconnect/correlation fixes, fork-at-compaction fixes, resume fixes, long-session memory improvements, model-change race fixes and background-shell timeout fixes are reasons to consider the update once aligned.

The inspected bridge provider constructs user-only prompt-stream messages, puts MCP servers at the top level, uses `bypassPermissions`, and disables Claude auto-compaction because Pi owns compaction. Historical import is through its transcript/session synchronization rather than replaying assistant records into the live prompt stream. Thus several changes above do not require a default-provider redesign. However, the bridge supports `pathToClaudeCodeExecutable`; its custom-executable path and the transcript/MCP integrations need candidate-version tests before overriding its exact SDK requirement. [U3: `src/index.ts`, `src/prompt-stream.ts`, `src/session-sync.ts`, `src/mcp-server.ts`]

MCP SDK v1 replacement is **a future migration**, announced in 0.3.340, not part of this candidate: the actual 0.3.346 peer metadata still names v1. Keep that distinction when choosing a subsequent bridge update. [U1, U2]

### Licence and publisher evidence

The SDK `LICENSE.md` is byte-identical between versions. The README change concerns `/core` exports, not its legal section. Both Linux native packages retain byte-identical `LICENSE.md` and README files. The SDK metadata still says `SEE LICENSE IN README.md`; native packages say `SEE LICENSE IN LICENSE.md`. These remain Anthropic's supplied terms, **not an MIT relicensing**. Preserve them in the generated distribution inventory. [U1, U4, U5, P3]

The root README explicitly says its root bundle inlines peer dependencies, unlike `/core`. The native tarballs contain only `claude`, package metadata, README and licence; they do not supply a separately reviewable full native third-party SBOM. The package dependency declarations and exposed licence files show no change of licence, but this research does **not** certify every dependency embedded inside the opaque native executable. Do not equate unchanged npm peers with a verified unchanged native dependency closure. [U4, U5]

The repository URL and maintainer list are unchanged. Both versions use a GitHub Actions trusted publisher, but its OIDC configuration identifier changes, and publishing metadata moves from an `apps` workflow workspace to `apps-publisher`. This is a publisher-pipeline change to note, not proof of compromise. [U1]

Both registry signatures on each of the six inspected records (root SDK and Linux glibc x64/arm64, old and new) verified against the registry's advertised ECDSA public key, key ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. Verification used the signed `name@version:integrity` payload. All six downloaded tarballs also matched their SHA-512 registry integrity. **No `dist.attestations` field was advertised in those records**, so no provenance attestation was obtained or verified. Trusted publishing and registry signatures are not a source-build provenance attestation. [U1, U5, U6]

### Both archive targets and size effect

The Linux packages are prebuilt executables selected by OS, CPU and `libc: glibc`; Habitat uses x64 for `linux-amd64` and arm64 for `linux-arm64`. No native compilation/install script is required by these packages. Musl, Darwin and Windows variants belong in the resolution lock but not the Ubuntu target payload. Exact glibc/CPU runtime compatibility still needs execution on each native target; metadata and a tarball download do not prove it. [U5, P2, P3]

Measured tarball bytes and registry unpacked bytes:

| Package | 0.3.321 compressed / unpacked | 0.3.346 compressed / unpacked |
| --- | ---: | ---: |
| SDK root | 1,507,185 / 5,182,471 | 1,561,687 / 5,276,094 |
| Linux x64 | 159,254,839 / 341,910,621 | 155,155,606 / 305,489,333 |
| Linux arm64 | 160,278,961 / 341,501,965 | 159,358,984 / 327,739,733 |

The candidate itself is smaller natively. **The naive bump is not smaller**: retaining the bridge's old nested SDK adds another approximately 347 MB unpacked on either architecture relative to a properly aligned candidate closure. Relative to today's single SDK, that naive closure adds the new root SDK and candidate native package, roughly 311 MB amd64 or 333 MB arm64. These are decimal package-byte estimates, not measured final `core.tar.gz` sizes; the builder recompresses the whole payload. [U4, U5, scratch lock experiment, P3]

## 2. Required product work and focused proof

### Inputs and generated records

1. Resolve the bridge/SDK alignment explicitly. Regenerate `runtime/core/package-lock.json` from the chosen `runtime/core/package.json` with `--package-lock-only --ignore-scripts`; inspect every nested SDK/native package and actual resolution from the bridge directory. A root-version check alone will miss the split. [P1, U3]
2. Change the accepted SDK version in `internal/host/release_closure_linux.go` and its fixture in `release_closure_linux_test.go`. If the bridge changes, update its accepted version as well. [P4]
3. Align `internal/daemon/pi-device-test/package.json` and its lock with the SDK actually shipped. It currently only requests bridge 0.12.0, which selects SDK 0.3.321; otherwise passing bridge tests could still test the old SDK. [P5]
4. Carry `runtime/core/bridge-patch.json` through the selected bridge source. `scripts/core-runtime-build.py::patch_bridge` requires exactly one match. This patch enables only WebSearch/WebFetch in unrestricted turns; changing the SDK alone does not remove its purpose. If a newer bridge provides equivalent configuration, dropping the patch must be intentional and proven against turn-mode tests. [P3, P5]
5. Rebuild both core archives on their respective native Linux builders. The builder regenerates package/notice copies, component and file SHA-256 records, `artifact.json`, and archive sizes/digests; regenerate the release manifest and its digest using the rebuilt artifacts. Do not reuse the previous core archive. [P3, P6]
6. **No SDK-specific edit belongs in `runtime/core/artifact-lock.json`:** it contains Node and Rust tools, not npm tarball pins. Its existing Node/tool SHA-256s, released Cargo.lock inventories and crate licence records remain unchanged unless those tools change separately. The npm lock supplies SDK integrity. Likewise there is no reason to change `runtime/core/browser-lock.json`, the browser-profile Playwright wheel, `web/package-lock.json`, optional-profile locks or Ubuntu requirements for this SDK-only work. Rebuild records are different from changing unrelated input locks. [P1, P3, P6]

### Checks for the eventual implementation

- Lock-only resolution comparison, then clean `npm ci --ignore-scripts` with the pinned Node on each architecture. Assert one intended SDK version is resolved from the bridge and that the native executable used by sign-in/PATH matches it.
- Run `internal/daemon/pi-device-test/bridge-tools.test.mjs` against that **candidate-resolving** fixture, preserving the carried patch. It tests Pi tool dispatch versus Claude built-ins and restricted turn modes using a stand-in Claude process; extend the stand-in for initialization-delivered MCP configuration if necessary. Also cover prompt-stream input, cancellation, resume/fork/import and MCP tool-result correlation through the real candidate SDK. A fake Claude does not establish native binary behavior. [P5, U2]
- Run `./scripts/test-focused.sh --area go --go-package ./internal/host` and the corresponding `./internal/daemon` run. Relevant code includes closure version/platform checks, `TestReleaseExecutableArchitecture`, `TestReleaseNPMLockCPU`, native-Claude path selection and Claude-login fixtures. [P4, P6]
- Run `python3 scripts/test-profile-runtime-build.py`, then build core with `scripts/build-core-runtime.sh --target linux-amd64|linux-arm64` on each matching native builder. Use the `cmd/runtime-release` manifest/verification flow with the matching integrations archive; inspect complete component ownership and notices and run native Claude startup/version checks. A successful amd64 build is not arm64 evidence. [P3, P6]
- The integrated release still needs the ordinary clean gate. Login fixture tests do not establish live provider authentication, subscription entitlement or acceptance of updated upstream consumer terms. [P6]

**Executed for this research:** package/metadata and release-note retrieval; SDK manifest, README, licence and declaration diffs; native tarball inventories and licence comparisons; SHA-512 tarball and registry ECDSA signature verification; scratch root-only lock regeneration (npm 10.9.8, Node 22.23.2), which reproduced the duplicate closure. This scratch resolver version is not a pinned-Node native runtime qualification. No provider session, full core build, native executable execution or candidate bridge integration suite was run. `python3 scripts/validate-project-view.py` passed (17 pages), and `git diff --check` passed. No issue metadata changed, so no issue-metadata repair or scheduling was needed.

## 3. Product features touched

- **Subscription conversations and tool execution:** shipped `pi-claude-bridge/src/index.ts`, `src/mcp-server.ts`, `src/query-process.ts` and transcript/session helpers; registered through `internal/daemon/pi_device_linux.go` and used by the Pi RPC conversation process. Streaming, stop/resume/fork, MCP tool dispatch and history synchronization depend on the SDK. [U3, P2]
- **Search and turn approvals:** `runtime/core/bridge-patch.json`, `internal/daemon/process-extension.mjs`, `turn_modes_linux.go` and the bridge-tools device test. Claude-native web tools bypass Pi dispatch, so new SDK features cannot be allowed to bypass text-only/per-call-approval behavior. [P3, P5]
- **Claude subscription sign-in and standalone workers:** `internal/daemon/claude_login_linux.go::claudeCodeDir`, `claudeLogin.command`, and `agent_path_linux.go` select the root architecture package's `claude`. This is the concrete other half of the split-version problem. [P2]
- **Model availability and background generation:** `pi_models_helper.mjs`, `title-helper.mjs`, `icon-helper.mjs`, `title_linux.go`, and `background-model.mjs` load or select bridge models. Do not claim SDK upstream additions automatically add Habitat model/UI features. [P2]
- **Install/upgrade acceptance and disk footprint:** runtime builder inventory and `internal/host/release_closure_linux.go`. Nested dependencies remain real shipped components even when the verifier accepts the root version. [P3, P4]

## 4. Optional capabilities — separate proposals, not bump scope

| Upstream capability | Potential product value and required work |
| --- | --- |
| `Interrupt` hook; hook model/context-window metadata; described tool-progress heartbeats | Better stop/progress reporting. Translate only needed events through the bridge and existing Pi/daemon contracts; handle progress without a parent tool call and test cancellation ordering. |
| More specific startup failures and settings/plugin warnings | Better actionable sign-in/configuration errors. Add a bounded, privacy-safe mapping in the daemon rather than forwarding arbitrary raw upstream error text. |
| Archive/unarchive SDK sessions and `getSessionInfo` in `/core` | Possible native Claude-history tooling, not a replacement for Pi's canonical history. First establish a product need and ownership; do not add a parallel Habitat session registry. |
| Initialization-delivered settings and MCP configuration | Reduce sensitive configuration in process arguments. MCP delivery already changes in this candidate; settings delivery remains opt-in. Test custom executables and spawn/protocol adapters before selecting it. |
| Auto-mode unchecked-action callback, policy matching and new skill-shell hooks | Potential future policy integration, requiring an explicit authority/approval design. Do not enable auto mode or silently change the Pi turn-mode boundary as part of this bump. |

These proposals derive from the upstream notes and types; none is implemented or scheduled here. The `/testing` SessionStore conformance helper is not immediately useful to Habitat: adopting a new session store would add a second authority without an established need. [U2, U4, root `AGENTS.md`]

## 5. Verdict and next action

**needs-work**, not `hold`: the candidate is present, signatures and integrity verify, engine requirements fit and exposed licence text is unchanged. The observed blocker is product dependency alignment, not an established upstream regression. Have the conductor coordinate this SDK update with the bridge upgrade, then prove one aligned SDK/native closure and restricted-turn behavior. An override is possible work to evaluate, not an already authorized safe mechanical bump. No pin, lock, code, issue metadata or scheduling was changed by this research.

## Sources

Upstream sources were retrieved on 2026-12-12. Registry metadata and tarball comparisons above are direct observations, not inferences from version numbering.

- **U1:** npm registry package metadata: `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk` (versions 0.3.321/0.3.346, timestamps and dist-tags).
- **U2:** Anthropic release notes for every published release in the interval: `https://api.github.com/repos/anthropics/claude-agent-sdk-typescript/releases?per_page=50`; human-readable releases: `https://github.com/anthropics/claude-agent-sdk-typescript/releases`. Individual notes are under `/releases/tag/v0.3.<version>`.
- **U3:** published bridge source: `https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz`, especially `package.json` and `src/` files named above; corroborated by the checked-in core lock.
- **U4:** actual old/new SDK distributions: `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.321.tgz` and `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.346.tgz`. Compared manifests, `sdk.d.ts`, README and licence, rather than treating generated bundle filenames as semantic changes.
- **U5:** native metadata at `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk-linux-x64/0.3.346` and `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk-linux-arm64/0.3.346`, also queried with `/0.3.321`; downloaded each record's `dist.tarball` and compared inventories/licences.
- **U6:** registry signature keys: `https://registry.npmjs.org/-/npm/v1/keys`.
- **P1:** `runtime/core/package.json`, `package-lock.json`, `artifact-lock.json`, `browser-lock.json`.
- **P2:** `internal/daemon/` paths named in section 3; `claude_login_linux_test.go` and `agent_path_linux_test.go`.
- **P3:** `scripts/core-runtime-build.py`, `scripts/build-core-runtime.sh`, `runtime/core/bridge-patch.json`, `runtime/core/AGENTS.md`.
- **P4:** `internal/host/release_closure_linux.go` and `release_closure_linux_test.go`.
- **P5:** `internal/daemon/pi-device-test/package.json`, `package-lock.json`, `bridge-tools.test.mjs`; `internal/daemon/process-extension.mjs`.
- **P6:** `TESTING.md`, `docs/operations.md` section “Build and verify runtime archives”, `runtime/profiles/AGENTS.md`.
