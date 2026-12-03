Verdict: needs-work

# Claude Agent SDK 0.3.321 → 0.3.336

Researched 2026-12-03, approximately 22:30 UTC, against product commit `df6117878`. No runtime input was changed. **Do not automatically raise only the direct SDK pin:** the pinned bridge requires exactly 0.3.321. A disposable npm resolution reproduced two SDKs and two native Claude Code packages, leaving conversations on the old version while the product's login path uses the new one. Decide and qualify a coordinated bridge/SDK update first.

## 1. Installability and upstream changes

### Requirements and dependency resolution

Both published wrapper manifests require Node `>=18.14.0`; core actually pins **22.23.5** in `runtime/core/artifact-lock.json`, not the older example version in TESTING.md. Both versions have the same peers (`zod ^4.0.0`, `@anthropic-ai/sdk >=0.93.0`, `@modelcontextprotocol/sdk ^1.29.0`), no ordinary dependencies or install scripts, and eight exactly versioned optional native packages. Only their versions change. The two Linux glibc packages also declare no dependencies or scripts. Ubuntu 24.04's two runtime targets have matching packages; this is a precompiled executable, not a new node-gyp build. [S1–S3; `runtime/core/artifact-lock.json`]

The published `pi-claude-bridge@0.12.0/package.json` pins the SDK to **exactly `0.3.321`**. Its `src/index.ts` imports `query` by ordinary package resolution. A fresh scratch manifest with just that bridge and SDK 0.3.336, resolved with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, produced:

```text
node_modules/@anthropic-ai/claude-agent-sdk                         0.3.336
node_modules/pi-claude-bridge/node_modules/@anthropic-ai/claude-agent-sdk 0.3.321
```

Both versions' native platform packages appeared at the corresponding levels too. This is demonstrated npm behavior, not a prediction from semver alone. Core has no SDK override. The device fixture declares only the bridge, so its SDK would stay on 0.3.321 even after a direct core-pin bump. [S4; `runtime/core/package.json`; `internal/daemon/pi-device-test/package.json` and lock]

**Recommendation:** coordinate with a bridge release that explicitly supports this SDK. If none is selected, a narrow override to the direct SDK is a possible product-owned compatibility choice, not an automatic bump. Apply any chosen resolution consistently to core and device fixtures and prove the SDK resolved *from the bridge*, not merely the top-level version. No override or bridge upgrade was made here.

### Compatibility changes across the interval

Reviewed every published SDK release note in the interval (322, 323, 325–336; the queried release list has no 324), and compared both downloaded npm wrapper trees, manifests, declarations and README. Notable changes:

- **327:** startup/query/prewarm reject non-serializable options; hook collections must be arrays. Agent-local in-process MCP servers are deprecated/ignored in favor of top-level servers. The bridge's inspected provider path uses a settings object and top-level MCP servers, with no supplied hook collection.
- **333:** `mcpServersDelivery` defaults to `initialize`, rather than argv. A separately configured Claude Code older than 2.1.326 needs explicit `argv` or an upgrade. The bridge exposes `provider.pathToClaudeCodeExecutable` and does not set delivery mode. Bundled 2.1.336 is compatible, but a custom executable is a real compatibility edge to qualify/document; do not silently overwrite personal configuration.
- **332:** `setPermissionMode()` no longer has a strict `Promise<void>` result. **325:** `ProposeSkillsInput.skillMd` becomes optional. Neither is used by the inspected bridge provider path; external consumers may need type changes. The declaration diff also replaces built-in `ProposeGoal` with `SetGoal`.
- **325/328:** sandboxed shell auto-approval and rewritten-command permission behavior change. The bridge provider uses `bypassPermissions` with Pi-served tools; these changes do not replace Habitat's turn-mode enforcement. Preserve its separate native-search restriction.
- **330:** malformed JSON settings now throw; **334:** new startup reasons cover pending consumer terms and missing resume targets. **335:** Agent result text and PDF-page output lifetime change. Habitat's ordinary tools are Pi tools, not these native Agent/Read tools; do not assume every upstream tool-output change affects the browser contract.
- **334:** native automatic compaction defaults change on many 1M models. Bridge `src/cc-child.ts` already sets `DISABLE_AUTO_COMPACT=1` because Pi owns compaction, so do not import the new native threshold into Habitat's context display.
- Fixes include MCP reconnect/result routing (326's fix was reverted in 327 and reworked in 330), MCP request-id collisions (334), resume/compaction transcript handling, memory retention, and fuller query errors (336). These make bridge tool dispatch, resume and error propagation the important regression surfaces.

These are upstream changes, not all required product adaptations. The verified duplicate-resolution problem alone prevents a `safe-to-bump` classification. The minified implementation and embedded native application were not exhaustively audited. [S5; S1–S4 tarball declarations and bridge source]

### Supply chain and licence

At observation, npm `latest` and `next` both named 0.3.336; it was not deprecated, yanked or superseded. Registry publication was **2026-12-03T18:12:15.939Z**, roughly four hours old; the baseline was published November 9. GitHub's release timestamp is later than npm's, so release age here uses the registry. Repository identity, the 15-entry maintainer list and GitHub Actions trusted-publisher configuration were identical in both version records. No unexpected dependency family or install script appeared. [S1, S5]

All six downloaded tarballs (two wrappers plus both versions of both glibc native packages) matched registry SHA-512 integrity. Both registry signatures on each of the six version records verified with Node's crypto implementation against the npm public key endpoint, using npm's `name@version:integrity` payload. The key id was `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. This authenticates registry metadata, not build provenance or source equivalence. Neither wrapper version advertised `dist.attestations`; the candidate's attestation endpoint returned HTTP 404. **No provenance attestation was verified.** Trusted-publisher metadata is not a substitute. [S1–S3, S6]

Wrapper and Linux native `LICENSE.md` files are byte-identical across the versions and retain Anthropic's proprietary terms pointer; wrapper `license` remains `SEE LICENSE IN README.md`, native packages `SEE LICENSE IN LICENSE.md`. README changes concern exports, not the legal paragraphs. Do not label these components MIT. Current upstream hosting guidance requires the unmodified Claude Code binary and users' own authentication; this report does not re-decide the product's established redistribution basis. [S1–S3, S7]

**Bundled-dependency limit:** root SDK code bundles dependencies; each native tarball contains only `claude`, package metadata, README and LICENSE, not a separately enumerated third-party source/licence inventory. The wrapper's dependency declarations are unchanged, but that does not prove that every dependency compiled into Claude Code has unchanged terms. No complete embedded licence/SBOM comparison was available in these artifacts. Preserve all supplied bytes/notices and do not claim a new blanket redistribution clearance. [S1–S3 tarball inventories]

### Architecture and size impact

Measured downloaded tarballs and registry unpacked sizes, in bytes (not estimated final core archive sizes):

| Package | Compressed 321 → 336 | Unpacked 321 → 336 |
| --- | ---: | ---: |
| SDK wrapper | 1,507,185 → 1,572,125 | 5,182,471 → 5,313,565 |
| linux-x64 glibc | 159,254,839 → 195,569,984 | 341,910,621 → 425,919,541 |
| linux-arm64 glibc | 160,278,961 → 193,510,592 | 341,501,965 → 408,676,437 |

With one SDK version, expanded native payload grows about **84.0 MB on amd64** and **67.2 MB on arm64**. A naive direct-pin bump additionally retains the entire old bridge-owned native payload. Wrapper file count grows from 21 to 31, principally additional split `core-*.mjs` chunks; each native package still has four files. The SDK manifest names Claude Code 2.1.336. npm's OS/CPU/libc selection should fetch the matching glibc artifact, not both CPUs or musl; lockfiles still record all optional targets. Check actual native builds, rather than treating a package-lock-only result as installation proof. No target archive or native model turn was built/run in this research. [S1–S3; `scripts/build-core-runtime.sh`; `scripts/core-runtime-build.py`]

## 2. Required bump work and proof

After the bridge/SDK resolution choice:

1. Update `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with scripts disabled, reviewing the full graph and optional native packages. Synchronize `internal/daemon/pi-device-test/package.json` as necessary and regenerate its lock. Assert that bridge-side module resolution returns 0.3.336 and that no stale nested SDK/native binary remains.
2. Update the exact accepted SDK version in `internal/host/release_closure_linux.go` and matching fixture in `internal/host/release_closure_linux_test.go`. If the bridge changes too, update its accepted version as well.
3. Preserve and recheck `runtime/core/bridge-patch.json`: `scripts/core-runtime-build.py:patch_bridge` must find exactly one source match. The patch grants only WebSearch/WebFetch and switches them off outside full-tool turns. An SDK-only change does not change the bridge source, but a coordinated bridge upgrade may move that source and require deliberate patch adaptation. There is no carried SDK source patch.
4. **Do not regenerate unrelated inputs:** `runtime/core/artifact-lock.json` contains Node and Rust tools, not SDK tarball digests. Its sha256 pins, Rust Cargo/crate licence records, Ubuntu requirements and `runtime/core/browser-lock.json` stay unchanged for an SDK-only update. No web package lock or generated browser contract changes follow merely from this SDK version.
5. Rebuild both target core archives on their respective native builders. npm integrity comes from the lock; `core-runtime-build.py` regenerates file sha256s, component hashes, notice/licence membership, archive sha256 and `artifact.json`. The release manifest must carry the new archive records and its new digest. Do not reuse the previous core archive. Preserve SDK/native LICENSE and README plus all dependency notices. Required integrations remain part of complete release verification; unrelated profile pins need not move.

Focused acceptance plan, **not results claimed by this research**:

- Run the pinned fixture's `bridge-tools.test.mjs`, `bridge-transcript.test.mjs`, `claude-default.test.mjs` and relevant background-model/recap tests with the chosen dependency graph. Confirm text-only and approval turns cannot execute native search and Pi tools still traverse the companion hook. The fake Claude protocol fixture must remain faithful to initialize-delivered MCP configuration; a fake that ignores delivery cannot qualify a custom old CLI.
- Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` and the corresponding `./internal/host` run. Cover native login/status, model discovery, titles/recaps, release closure and target selection.
- Run `python3 scripts/test-profile-runtime-build.py`; build core for `linux-amd64` and `linux-arm64`; run `TestReleaseClosureBuiltCore` with each native build's `OH_CORE_ARTIFACT_DIR`. Verify the complete release using `cmd/runtime-release`, including required integrations. Exercise bundled CLI startup/auth status in synthetic homes; real-provider entitlement remains separate.
- Follow TESTING.md for integrated clean-gate and real-Pi acceptance when preparing the release. A fixture-only success proves neither cross-UID isolation nor upstream provider behavior.

Sources: `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md` (“Build and verify runtime archives”), the named source files and S4–S5.

## 3. Product features touched

- **Claude subscription conversation execution, streamed replies, tool calls and resume:** `runtime/core/agent-bin/pi` loads `pi-claude-bridge`; upstream bridge `src/index.ts`, `src/mcp-server.ts`, `src/query-process.ts` and transcript code consume the SDK. `internal/daemon/process-extension.mjs` governs Pi tool execution; `runtime/core/bridge-patch.json` governs native search availability.
- **Native Claude sign-in/status:** `internal/daemon/claude_login_linux.go:claudeCodeDir` selects the *top-level* architecture-specific binary directly. This is why a split dependency graph matters: login and conversations would run different Claude Code versions.
- **Model selection and auxiliary model calls:** `internal/daemon/pi_models_helper.mjs`, `pi_models_linux.go`, `background-model.mjs`, `title-helper.mjs`, `icon-helper.mjs`, and `recap_linux.go` consume the shipped provider path. They benefit from SDK fixes only when the bridge actually resolves the candidate.
- **Packaging and installation acceptance:** `scripts/core-runtime-build.py`, `internal/host/release_closure_linux.go`. No direct web UI/schema change is established by the package diff.

Sources: named product paths and S4.

## 4. Optional capabilities, outside the bump

1. **Better startup explanations:** map the new missing-resume and pending-terms reasons, plus settings-not-in-effect warnings, into actionable provider failures. This needs bridge propagation, product-safe error classification in `internal/daemon/ai_refusal_linux.go`, and tests that do not leak paths or provider payloads. Recommended first follow-up; don't expose raw errors.
2. **More informative long-running work:** bridge can forward new heartbeat descriptions and shell duration fields; Habitat would need stable attribution to tool/task rows and ordering tests before displaying them. New `Interrupt` and `PreSkillShellCommand` hooks could support diagnostics, but must not become a parallel permission authority bypassing Pi.
3. **Native Claude session archive/unarchive:** SDK now offers these mutations and archived metadata. Habitat would need an explicit native-history integration and ownership tests; Pi conversations are not automatically Claude sessions. Avoid a second history registry.
4. **Finer usage display:** SDK usage responses add precise utilization values. Supporting them needs bridge forwarding and a product contract/UI choice; the current bump should not invent a separate quota tracker.

These are proposals, not accepted work or changes made here. [S5; relevant product paths above]

## 5. Verdict and evidence limits

**needs-work**, not `hold`: available artifacts match registry signatures and integrity, platform support and Node requirements remain suitable, and no new manifest-level licence or supply-chain anomaly was found. But the naive bump demonstrably leaves the executing bridge on 0.3.321 and duplicates large native payloads. A coordinated bridge compatibility choice and resolution regression check are necessary before this can become mechanical. Custom old executables and the absence of a complete embedded licence/provenance record remain explicitly bounded uncertainties, not verified compatibility or accusations of a compromised release.

Performed: registry/release-note retrieval, six tarball integrity and signature verifications, package/tree/type/README/licence comparisons, native package inventories and size measurements, scratch npm resolution reproduction, and repository call-path inspection. Did not run a model turn, native arm64 executable, complete runtime build or product suite. Report validation: `git diff --check` and `python3 scripts/validate-project-view.py`.

## Upstream sources

All sources are upstream publisher/registry artifacts, retrieved December 3, 2026. Package artifacts, not a reconstructed source diff, were used for shipped-byte comparisons.

- **S1:** [npm full SDK registry metadata](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk), including both version records, publication times, dist-tags and tarball URLs. Downloaded `claude-agent-sdk-0.3.321.tgz` and `claude-agent-sdk-0.3.336.tgz` from the registry; compared their shipped manifests, README, LICENSE, types and file sets.
- **S2:** [linux-x64 0.3.321](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64/0.3.321) and [0.3.336](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64/0.3.336), plus their integrity-checked tarballs.
- **S3:** [linux-arm64 0.3.321](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64/0.3.321) and [0.3.336](https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64/0.3.336), plus their integrity-checked tarballs.
- **S4:** [published bridge 0.12.0 tarball](https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz), especially `package.json`, `src/index.ts` and `src/cc-child.ts`.
- **S5:** [SDK upstream releases](https://github.com/anthropics/claude-agent-sdk-typescript/releases) and [release API](https://api.github.com/repos/anthropics/claude-agent-sdk-typescript/releases?per_page=30), tags v0.3.322 through v0.3.336. Use individual tag pages for the dated changes summarized above.
- **S6:** [npm registry signing keys](https://registry.npmjs.org/-/npm/v1/keys); [candidate attestation endpoint](https://registry.npmjs.org/-/npm/v1/attestations/@anthropic-ai%2fclaude-agent-sdk@0.3.336) (404 at observation).
- **S7:** [Anthropic legal and compliance guidance](https://code.claude.com/docs/en/legal-and-compliance), the target named by the unchanged packaged licences.
