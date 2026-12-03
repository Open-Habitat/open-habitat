Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.335

Assessed 2026-12-03 against repository commit `5ab04bbd2cac43a7c5ef19942aaf1a1f90b789fb`.

**Do not automatically raise only the direct pin.** `pi-claude-bridge@0.12.0` itself requires SDK **exactly 0.3.321**. A scratch resolution of the proposed direct change installs 0.3.335 at the root and leaves 0.3.321 nested under the bridge. Conversations would still use the old SDK/native executable while the daemon's fixed-path login uses the new executable. Resolve this dependency ownership deliberately, then qualify the resulting single SDK closure. This is a demonstrated resolution problem, not an upstream regression allegation. [R1, R3, U3]

## 1. Installability and upstream changes

### Requirements and breaking changes

The candidate exists, is not marked deprecated, and was both npm `latest` and `next` when fetched. Publication was **2026-12-02 21:55:58 UTC** (about five hours before this inspection); 0.3.321 was published November 9. It is young, not superseded at inspection time. Node remains `>=18.14.0`; core actually locks **22.23.5**, which satisfies it. The publisher's Node 24 version is build metadata, not a consumer requirement. Type declarations still require TypeScript 5+. Export entry points and peer ranges are unchanged: Zod `^4.0.0`, Anthropic SDK `>=0.93.0`, MCP SDK `^1.29.0`. [U1, U2, R1]

The full upstream changelog and downloaded declaration/bundle diff were inspected, not just the final patch notes. Important changes across the interval: [U2, U4]

- **0.3.327:** `query`, `startup`, and `prewarm` reject unserializable options; hook events and matcher hooks must be arrays. Agent-local in-process MCP servers are deprecated and ignored; register them at top level. The bridge constructs ordinary settings objects and top-level in-process MCP servers, so these changes do not by themselves require provider changes.
- **0.3.333:** external MCP delivery defaults to initialization over stdin instead of command-line arguments. A custom Claude executable older than 2.1.326 needs updating or explicit `mcpServersDelivery: 'argv'`. Bundled 2.1.335 qualifies; the bridge's in-process MCP server is explicitly outside this change. Its optional custom-executable setting still deserves a compatibility case, not an unconditional fallback to argv.
- **0.3.332:** `setPermissionMode()` resolves to `{mode}` or `undefined`, rather than `void`; consumers explicitly typing `Promise<void>` break. No such typed consumer was found in the product/bridge paths inspected.
- **0.3.325/328:** sandboxed Bash no longer auto-approves without explicit configuration; out-of-scope read-only Git commands enter permission handling; rewritten shell commands use the rewritten command's sandbox eligibility. The provider normally disables built-in filesystem/shell tools, serves Pi tools through MCP, and uses `bypassPermissions`. Preserve the product's separate Pi dispatch gate, rather than treating SDK permissions as its replacement.
- **0.3.330:** invalid JSON-string settings throw; additional invalid-settings/managed-hook warnings can arrive. Resume/compaction transcript fixes, long-running MCP reconnect fixes, and reduced retained memory are relevant to bridge sessions. The transient 0.3.326 request-ID change was reverted in 0.3.327; 0.3.330 restores the reconnect fix with numeric IDs that can exceed 1,048,575. Fixtures must not assume small IDs.
- **0.3.334:** default auto-compaction changes toward 400K on many 1M models. The pinned bridge disables Claude auto-compaction (`DISABLE_AUTO_COMPACT=1`) because Pi owns it: do not independently change Habitat's context policy as part of this bump.
- **0.3.335:** Agent result content loses its leading called-tools list; PDF page image files must be consumed from results or a synchronous PostToolUse hook, not read from `file.outputDir` later. Neither built-in Agent nor Read is enabled by Habitat's provider patch (only WebSearch/WebFetch are added). These still matter for any future native-tool integration, not current Pi file tools.
- 0.3.322 and 0.3.324 document Claude Code parity updates only. Additions to startup-failure reasons, progress events and tool-result metadata should remain forward-compatible with consumers that ignore unknown fields. [U4, U3, R2]

### Supply chain and licences

Downloaded both wrapper tarballs and both glibc Linux packages at both versions. All **six tarballs matched registry SHA-512 integrity**. Both registry signatures on each of the six records verified cryptographically against npm's published signing key (`SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`). Both versions retain the same maintainer list, repository/homepage, and GitHub Actions trusted-publisher configuration. No package install scripts, new ordinary dependencies, or new optional platform families appear. The eight optional platform packages advance together to the candidate version. [U1, U2, U5]

**No `dist.attestations` is published in those six metadata records.** Trusted-publisher metadata and valid registry signatures are useful but are not a verified source-to-build provenance attestation. Do not describe this candidate as provenance-attested. [U1, U5]

The wrapper still declares `SEE LICENSE IN README.md`; its README changes only the `/core` API description, not its terms references. Linux packages still declare `SEE LICENSE IN LICENSE.md`; their licence text is unchanged and points to Claude Code's legal agreements. This is not a switch to MIT. The wrapper root bundle inlines peer code; the declared peer ranges are unchanged, but that does **not** prove the versions or licence inventory of every embedded dependency stayed fixed. A comment-level scan found the old wrapper's MIT `mime-types` banner absent from the candidate's JavaScript files. That is not proof of a violation or that the dependency remains: minified/chunked bundle and embedded native dependency attribution was not fully reconstructed. Retain the supplied files and review embedded notices before claiming complete redistribution closure; this research establishes unchanged declared terms, not a fresh legal approval. [U2]

### Both archive targets

The platform packages contain a native `claude` executable plus metadata, README and licence (four files each), not a newly introduced node-gyp module or postinstall download. Both glibc packages retain `os: linux`, CPU-specific metadata and `libc: glibc`. ELF inspection confirms x86-64 and AArch64 respectively, with highest referenced GLIBC symbol version **2.26** at both endpoints. Native execution on Ubuntu 24.04 still needs actual target qualification. Both versions' native binary SHA-256 values match their SDK `manifest.json`; candidate values are `bddfd8542422b9ffa26d9d21e5cad439fa825a211ec471cbe36b79ba51fbd848` (x64) and `118fd760c9d782a5068216f28fb5c6f47cdfe14cec629c9236685a96670dc6c8` (arm64). [U2, R2]

Measured tarball bytes / registry unpacked bytes:

| Package | 0.3.321 | 0.3.335 |
| --- | ---: | ---: |
| JS wrapper | 1,507,185 / 5,182,471 | 1,562,865 / 5,274,825 |
| linux-x64 | 159,254,839 / 341,910,621 | 193,044,497 / 420,070,533 |
| linux-arm64 | 160,278,961 / 341,501,965 | 190,906,004 / 402,974,885 |

With one SDK copy, native unpacked growth is approximately **78.2 MB amd64 / 61.5 MB arm64**. A direct-only bump retains the entire old nested SDK as well, adding roughly another 347 MB unpacked on either target. These are package measurements, **not measured core archive sizes**. Native target npm selection should retain the matching glibc package, not all eight platforms; validate that in each built archive. [U1, U2, R1, R2]

## 2. What the bump must change and prove

### Resolve the bridge first

In a fresh scratch directory, copied core `package.json`/`package-lock.json`, changed only the direct SDK pin and ran `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` (npm 10.9.8). The resulting lock contained:

```text
node_modules/@anthropic-ai/claude-agent-sdk                                      0.3.335
node_modules/pi-claude-bridge/node_modules/@anthropic-ai/claude-agent-sdk         0.3.321
```

Both copies carried their own platform dependencies. No repository lock was changed. npm also emitted the existing optional Pi peer-range conflict from `@aliou/pi-utils-settings`; the resolver completed. This is lock-resolution evidence, not an installed-core pass. [R1, U3]

**Recommendation:** qualify an explicitly documented SDK override for the pinned bridge, mirrored in the device-test fixture, or take an independently assessed bridge release that itself pins the candidate. Do not silently force that override in an automated pin-only change. The compatibility check must resolve the SDK from the bridge's own module location and require the intended version; checking only the top-level version misses this failure. [R1, R3, U3]

### Regeneration scope

- Update `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with scripts disabled, reviewing the entire resolution diff. Align `internal/daemon/pi-device-test/package.json` and its lock with the chosen dependency policy; currently that fixture gets 0.3.321 solely through the bridge. Otherwise green device tests exercise the wrong SDK. [R1]
- Change the accepted SDK version in `internal/host/release_closure_linux.go` and its fixture in `release_closure_linux_test.go`. `CoreAgentTools` concerns other binaries, not this SDK. [R4]
- Preserve `runtime/core/bridge-patch.json`: `scripts/core-runtime-build.py::patch_bridge` must still find its old text exactly once. It patches bridge source, not the SDK, enabling provider search only under the companion's allowed turn mode. An SDK bump alone does not justify removing it. [R2]
- Rebuild **both** core archives on their native architecture. The builder regenerates notices/licence membership, every file/component SHA-256, `artifact.json`, archive digest/size and expanded size. Generate a fresh release manifest/digest rather than reuse an old core. SDK tarballs are npm-integrity locked, **not entries to add to `runtime/core/artifact-lock.json`**. That file's Node/tool hashes, Rust Cargo/crate licence records, Ubuntu requirements and `browser-lock.json` need no change for this SDK-only update. Neither does `web/package-lock.json`. Reassess those only if the chosen solution changes their owning components. [R1, R2, R4, R5]

### Focused acceptance after the dependency decision

1. Assert one intended SDK resolution from both root and bridge; inspect the matching platform closure and absence of old nested SDK binaries in both archives.
2. Run the fixture's `bridge-tools.test.mjs`, `bridge-transcript.test.mjs` and `models.test.mjs` against the **candidate**, with synthetic homes. They exercise patched bridge MCP dispatch/turn refusal, transcript handling, model discovery and native auth-status shape. Run affected process-extension cases too. A stand-in Claude process proves protocol/dispatch behavior, not provider interoperability. [R3]
3. Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and the corresponding `./internal/host` focused run. Include login/onboarding, native model/helper and release-closure coverage. Run `python3 scripts/test-profile-runtime-build.py`. [R3–R5]
4. Build using `scripts/build-core-runtime.sh --target linux-amd64 <new-absolute-output-directory>` and the corresponding `--target linux-arm64` invocation on native builders; qualify each output with `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`. Also cover `TestReleasePlatformPackages`, `TestReleaseExecutableArchitecture`, `TestReleaseNPMLockCPU` and ordinary `TestReleaseClosure` tests. [R4, R5]
5. A bounded native bridge smoke should cover initialize, Pi-served tool result, interruption, resume and built-in search availability/refusal. Test any supported custom executable path explicitly. Do not infer this or cross-UID isolation from static analysis or the lock-only experiment. [R2, R3, R5]

No product tests, native Claude execution, full core build or live provider turn were run in this research-only task. Report validation is recorded below.

## 3. Product features affected

- **Claude subscription onboarding/login/status:** `internal/daemon/claude_login_linux.go` selects the top-level architecture-specific binary; `claude_onboarding_linux.go` controls onboarding. This is why a split SDK closure matters even if conversation behavior initially appears unchanged. [R3]
- **Claude-backed conversations, streamed answers, custom tools, abort and resume:** upstream `pi-claude-bridge/src/index.ts`, `src/mcp-server.ts`, and `src/query-process.ts`, loaded by the product's Pi integration. `internal/daemon/process-extension.mjs` guards tool dispatch and bridge transcripts; `runtime/core/bridge-patch.json` exposes subscription WebSearch/WebFetch. [U3, R2, R3]
- **Model selection and auxiliary generation:** `internal/daemon/pi_models_helper.mjs`, `title-helper.mjs`, `icon-helper.mjs`, `recap-extension.mjs`, and `background-model.mjs` can load/use the bridge. This does not upgrade unrelated Pi providers. [R3]
- **Installation and release verification:** `scripts/core-runtime-build.py` and `internal/host/release_closure_linux.go` inventory and verify changed bytes. No browser contract/schema change follows merely from the SDK pin. [R2, R4]

## 4. New capabilities — proposals, not bump scope

- **More useful progress:** hook-wait heartbeats, tool descriptions and shell duration could distinguish a running tool from a stalled session. Requires bridge event mapping, daemon event ownership and UI/contract work; do not pretend every hook heartbeat has a corresponding tool row. [U4]
- **Interrupt cause:** the new `Interrupt` hook reports source, reason and optional transport. A future bridge could expose these as interruption diagnostics, retaining the existing Pi abort semantics and testing duplicates/races. [U4, U2]
- **More precise usage:** `get_usage` gains optional `utilization_precise`. Supporting it requires a bridge/control-query integration and a display that tolerates missing precision; it is not automatically exposed by raising the package. [U4]
- **Native session archive flags and policy diagnostics:** `archiveSession`/`unarchiveSession`, `matchDeniedModels`, and machine-policy load warnings could support a future native Claude integration. Habitat currently uses Pi histories; do not create a second session registry or let a model-policy matcher replace enforcement. These need a product decision first. [U2, U4, R3]

## 5. Conclusion and evidence limits

**needs-work**, specifically to choose and validate a unified bridge/SDK dependency closure and preserve notice coverage. Registry/package inspection shows compatible declared runtime requirements and no observed maintainer/script/dependency-family surprise. It does not justify `hold` for a proven upstream regression, nor `safe-to-bump` for a direct-only edit which demonstrably leaves conversations on the old version.

Research checks: six integrity checks and twelve registry-signature checks passed; four binary manifest checks passed; both-version ELF/platform and declaration/README comparisons completed; scratch lock resolution reproduced the nested old SDK. Native target execution, complete embedded-dependency licence reconstruction and provider behavior remain unverified. `python3 scripts/validate-project-view.py` passed (14 pages); `git diff --check` passed. No parent decision was needed or taken; dependency alternatives above are recommendations only.

## Sources

Upstream sources retrieved on 2026-12-03; registry tarballs, rather than the public repository alone, are the published executable/package diff authority.

- **U1 — Registry metadata:** `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk` and version endpoints `/0.3.321`, `/0.3.335`; equivalent endpoints for `@anthropic-ai/claude-agent-sdk-linux-x64` and `-linux-arm64`. Provides publication time, tags, integrity, signatures, publisher, dependencies and sizes.
- **U2 — Published package contents:** tarballs named by U1's `dist.tarball`, including `package.json`, README, declarations, JS chunks, `manifest.json`, and each platform's executable/licence. Example: `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/-/claude-agent-sdk-0.3.335.tgz`.
- **U3 — Pinned bridge:** `https://registry.npmjs.org/pi-claude-bridge/0.12.0` and its tarball; inspected `package.json`, `src/index.ts`, MCP construction and executable selection.
- **U4 — Upstream changes:** `https://raw.githubusercontent.com/anthropics/claude-agent-sdk-typescript/main/CHANGELOG.md` (0.3.322–0.3.335), and `https://api.github.com/repos/anthropics/claude-agent-sdk-typescript/releases?per_page=25`. Candidate release: `https://github.com/anthropics/claude-agent-sdk-typescript/releases/tag/v0.3.335`. The web-rendered releases index lagged at 0.3.334; registry and GitHub API supplied 0.3.335.
- **U5 — Registry signing keys:** `https://registry.npmjs.org/-/npm/v1/keys`. Verified ECDSA SHA-256 signatures over `<name>@<version>:<dist.integrity>`; no source-build attestation claim.
- **R1 — Build inputs:** `runtime/core/{package.json,package-lock.json,artifact-lock.json,browser-lock.json}`; `internal/daemon/pi-device-test/{package.json,package-lock.json}`.
- **R2 — Packaging and patch:** `scripts/{build-core-runtime.sh,core-runtime-build.py}`, `runtime/core/bridge-patch.json`, `runtime/core/AGENTS.md`.
- **R3 — Product integration and fixtures:** `internal/daemon/` paths named above and `internal/daemon/pi-device-test/{bridge-tools,bridge-transcript,models}.test.mjs`.
- **R4 — Release verifier:** `internal/host/release_closure_linux.go`, `internal/host/release_closure_linux_test.go`.
- **R5 — Qualification rules:** `TESTING.md`, `runtime/profiles/AGENTS.md`, `docs/operations.md` section “Build and verify runtime archives”.
