Verdict: safe-to-bump

# Pi 1.9.0 → 1.9.1 runtime assessment

## Recommendation and evidence boundary

Raise the pin as a mechanical runtime update, including the product's exact-version guards and SDK fixture. No browser contract, credential authority, tool-dispatch policy or session-format adaptation was found necessary. This verdict authorizes that bounded implementation and its checks; it is **not** evidence that candidate runtime archives have already passed qualification.

Research baseline: product commit `4d62e4411ace9986085c068a8c548ffee90e7a86`. Upstream comparison: tags `v1.9.0...v1.9.1`, candidate commit `85d8aa1104042064da11f68c1f77cbd931dbb769`. Registry observation was around 2026-12-11 00:05 UTC: 1.9.1 was `latest`, not deprecated, and about 2 hours 13 minutes old. It was published on **2026-12-10 at 21:52:16.716 UTC**, versus 1.9.0 on December 9 at 21:09:27.838 UTC. The short age provides little field experience, but no observed supply-chain anomaly or regression warrants holding this patch. Recheck availability and supersession before implementing. [U1–U4]

## 1. Installability, changes and supply chain

### Compatibility and behavior

Both versions require Node `>=22.19.0`; core actually pins **22.23.5** for both targets in `runtime/core/artifact-lock.json`. The older Node number in testing prose is not the runtime input. All eight updated Pi packages retain the same engine requirement. No new installation-time runtime or compiler requirement was found. [U1, U5; P1]

The release has no announced breaking-change section. Inspection of the full tag diff and unpacked npm distributions found these relevant changes:

- **Model identity in system prompts.** `AgentSession` supplies the selected model's ID, name and provider to the new optional `BuildSystemPromptOptions.model`; prompt construction emits a `model` section and refreshes it when the model changes. Existing custom sections remain supported. This changes model input, not the RPC/session transport contract. Habitat's injected `open_habitat*` sections do not collide, and its context helper enumerates sections rather than assuming a fixed set.
- **Native HTML export accounting.** Export/share headers now include usage on tool results, standalone usage records, compactions and branch summaries, matching native session statistics. This does not change the stored usage representation or automatically change Habitat's own accounting UI.
- **MCP shutdown.** Stdio close stops waiting after about 2.5 seconds when a descendant retains output pipes; Windows process-tree cleanup also improves. The former matters on Linux during exit/reload/server disable, the latter does not add Linux artifacts.
- **Terminal rendering.** Width handling avoids expensive segmentation for more ordinary text; streamed Markdown reuses unchanged inline tokens. These improve Pi's TUI, not Habitat's independent Markdown renderer.
- **Radius and updater.** Radius defaults to `deepseek-v4.1-flash` instead of retired `balanced`; a one-time fullscreen terminal introduction and `/radius` animation/login entry are added. The introduction is in interactive mode, not RPC startup. Bun-global self-updates preserve a Bun shebang; Habitat's locked Node runtime does not use this update path.
- **Published catalog data.** The npm `pi-ai` tarball refreshes catalogs for Radius, GitHub Copilot, OpenRouter, NVIDIA, Kimi Coding, Together, Fireworks, Hugging Face, Baseten and OpenCode variants. These generated changes are visible in published bytes even though the source comparison mostly shows tests/catalog build inputs. Habitat's explicitly supported provider picker is not automatically expanded by them. [U2–U5; P2]

Radius's removed virtual default deserves attention for people using native Pi directly, but Habitat does not offer Radius in `pi_models_helper.mjs` and contains no `balanced` default to migrate. Its supported provider defaults are not changed by this patch. No additional product behavior decision is needed for the bump. [U3–U5; P2]

### Dependency and licence review

A scratch copy of the actual core manifest and lock, updated with `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, resolved successfully. Exactly **eight of the 230 locked package entries** changed: `pi-coding-agent`, `pi-agent-core`, `pi-ai`, `pi-codemode`, `pi-mcp`, `pi-schema`, `pi-telemetry` and `pi-tui`, all from the same scope and all 1.9.0 → 1.9.1. No package was added or removed; every other entry stayed identical. Third-party direct dependency versions in those Pi packages are unchanged. [U1, U5; P1; E1]

Npm reports an existing optional-peer mismatch: `@aliou/pi-utils-settings@0.19.2` declares Pi `>=0.74.0 <1`. A separate baseline resolution on unchanged 1.9.0 produced the same warning and an unchanged lock. It is not introduced by 1.9.1; do not broaden the bump by changing the process-extension dependency. Run its native integration test. [P1; E1]

All eight changed package declarations remain **MIT**; neither the relevant source licence nor their dependency declarations introduce a licence change. The coding-agent tarballs have no top-level LICENSE/NOTICE file in either version; the existing builder therefore uses the manifest's licence declaration for that component. No new `bundledDependencies` declaration appears. Bundled JavaScript is nevertheless present: compare the published bundle as well as npm's dependency graph, and preserve the generated inventory and all dependency notices. This is a no-observed-licence-change finding, not a blanket MIT grant for the entire archive: unchanged Claude SDK/bridge and other dependencies retain their own terms. Full rebuilt notice/file closure remains a release check. [U1, U3–U5; P1, P3]

### Authenticity and publication signals

- Downloaded both versions of all eight changed packages and verified their tarball bytes against registry SHA-512 integrity values.
- Cryptographically verified at least one npm registry ECDSA signature for **each of the sixteen tarballs' metadata records**, using npm's published registry key and the signed `name@version:integrity` message. Both coding-agent records carry key ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`.
- Candidate coding-agent integrity is `sha512-IAzHs+gTRro5W8vYKXeiP2MX6XgfjcTdTO/bflQQRRdlYz5j3cQHAS1wpJne1/kBCOyTxnGMxqmk5DpQHZkmLw==`.
- Registry maintainer lists, publishing identity metadata and repository metadata match between both versions for all eight packages. The repository remains `earendil-works/pi`; coding-agent's directory remains `packages/coding-agent`.
- Retrieved npm publish and SLSA v1 provenance attestations for 1.9.1. The decoded provenance names `refs/tags/v1.9.1`, `.github/workflows/build-binaries.yml`, GitHub-hosted Actions and the candidate commit above; its subject SHA-512 matches the downloaded archive. **This research did not independently verify the Sigstore certificate/transparency trust chain**. Presence and internally matching contents are not full provenance verification.
- None of the eight packages adds `preinstall`, `install` or `postinstall`. The coding-agent build/prepublish scripts are unchanged. Core's builder already installs with `npm ci --ignore-scripts`; the unchanged graph still marks `protobufjs` with an install script, which remains suppressed. [U1, U4–U6; P3; E1]

### Both archive targets and sizes

The eight updated packages are architecture-neutral JavaScript/data/WASM inputs, with no new CPU/OS-specific dependency or native build step. The unchanged graph includes `@silvia-odwyer/photon-node@0.3.4` and `quickjs-wasi@3.6.2` (WASM), plus Claude SDK platform packages. Linux x64 and arm64 SDK payload selection, locked per-target Node downloads and locked Chromium downloads are unchanged. No new per-target download is introduced by this Pi bump. [U1, U5; P1, P3; E1]

Measured downloaded sizes, in bytes:

| Input | 1.9.0 | 1.9.1 | Delta |
| --- | ---: | ---: | ---: |
| coding-agent compressed npm tarball | 8,073,088 | 8,107,265 | +34,177 |
| coding-agent registry unpacked size | 25,211,219 | 25,354,951 | +143,732 |
| all eight changed compressed tarballs | 10,208,756 | 10,247,615 | +38,859 |
| all eight changed registry unpacked sizes | 35,073,403 | 35,237,714 | +164,311 |

These are common input deltas for **both** `linux-amd64` and `linux-arm64`, not measurements of `core.tar.gz`. The coding-agent file count rises from 1,351 to 1,355. Final compressed archive sizes, file inventories, SHA-256s and native startup must be measured independently on each target; no architecture's full core archive was built in this research. [U1, U5; P3; E1]

## 2. Required bump work and proof

### Mechanical changes

1. Raise `runtime/core/package.json` and regenerate `runtime/core/package-lock.json`. Preserve unrelated resolutions; the scratch result demonstrates the expected eight-package delta.
2. Raise the Pi pin and lock in `internal/daemon/pi-device-test/` so native tests exercise the candidate, not 1.9.0.
3. Update exact-version acceptance in `internal/host/release_closure_linux.go` and its fixture `release_closure_linux_test.go`; `internal/daemon/pi_runtime_linux.go` and `pi_runtime_linux_test.go`; and the guards in `pi_device_helper.mjs`, `pi_google_login_helper.mjs`, `pi_credentials_helper.mjs`, `pi_models_helper.mjs`, `session_name_helper.mjs`, `context_detail_helper.mjs` and `recap_settings_helper.mjs` under `internal/daemon/`. These are mechanical acceptance constants, not an API redesign.
4. Rebuild both target core archives. `scripts/core-runtime-build.py` regenerates file/component SHA-256s, modes, component licence references, archive SHA-256, sizes and `artifact.json`; the release manifest must name the newly built closure. Never reuse 1.9.0 core bytes for the changed pin.
5. **Do not** regenerate `runtime/core/artifact-lock.json` just for Pi: it locks Node and the Rust tools, not npm tarballs. Its Node SHA-256s, tool archives, Cargo.lock/crate/SPDX records remain unchanged. Likewise `runtime/core/browser-lock.json`, the optional browser profile, Ubuntu requirements and `web/package-lock.json` do not need a Pi-only change. Generated release records do change, despite those input locks not changing.
6. Carry `runtime/core/bridge-patch.json` unchanged. The only core source patch is applied to `pi-claude-bridge@0.12.0` by `patch_bridge`; it must still match exactly once. No direct Pi source patch was found. Retain the launcher, taskfleet skill loader, page-reader loader and companion extensions. [P1–P4]

### Focused checks for the implementation

- Resolve/install both updated locks with install scripts disabled; inspect the full package diff, licences and integrity. Run the existing native process-extension test despite the pre-existing optional-peer warning.
- Run `./scripts/test-focused.sh --area go --go-package ./internal/daemon` against the updated fixture. This covers trusted runtime selection, native credentials/models/settings, context projection, RPC turns/abort, compaction/rewind, recap and `TestProcessPinnedPiBridgeAndWake`. In particular verify model switches keep Habitat's prompt sections and tool restrictions, with the added `model` section; text-only/per-call approval must still govern tools and bridge search.
- Run `./scripts/test-focused.sh --area go --go-package ./internal/host` for exact closure/target checks, including `TestReleaseClosure`, `TestReleasePlatformPackages`, `TestReleaseExecutableArchitecture` and `TestReleaseNPMLockCPU`. Run `python3 scripts/test-profile-runtime-build.py` for lock/target consistency.
- Build with `./scripts/build-core-runtime.sh --target linux-amd64 NEW_ABSOLUTE_OUTPUT_DIRECTORY` and separately `--target linux-arm64` on native builders. Verify each using `OH_CORE_ARTIFACT_DIR=<build output> go test ./internal/host -run TestReleaseClosureBuiltCore`, with the prerequisites in `TESTING.md`; verify the resulting release manifest with `runtime-release`.
- Use `OH_PI_ARTIFACT_DIR=<archive-directory> ./scripts/test-real-pi-controller.sh` for the real packaged controller under mapped UIDs. SDK tests alone do not prove packaged target executables or user isolation.
- If browser confirmation is needed, focus on `conversation-context-view.spec.ts`, `settings-model-picker.spec.ts` and `process-tray.spec.ts` through the focused runner; no UI change is proposed. The integrated clean gate belongs to the conductor/release, not this report. [P2–P4]

## 3. Product features touched

| Feature | Product paths and effect |
| --- | --- |
| Conversation turns and model switching | `internal/daemon/pi_rpc_linux.go`, `process-extension.mjs`: new upstream model identity joins existing Habitat prompt sections; RPC dispatch still owns the conversation. |
| Context inspection and estimates | `internal/daemon/context_detail_helper.mjs`, `context_detail_linux_test.go`; `web/tests/conversation-context-view.spec.ts`: generic section enumeration already accommodates `model`; prompt size changes slightly. |
| Model choice and native authentication | `internal/daemon/pi_models_helper.mjs`, credential/device/Google helpers, `pi-device-test/`: version guards must move together. The explicit supported-provider list does not expose Radius or every refreshed catalog. |
| MCP/integration shutdown | Pi launched by `internal/daemon/pi_rpc_linux.go`, and `cmd/open-habitat-mcp-relay/`: upstream transport cleanup benefits stdio servers without changing relay authority or browser contracts. |
| Agent processes and background work | `internal/daemon/process-extension.mjs`, `process_native_linux_test.go`, `runtime/core/taskfleet-skills.mjs`, `runtime/core/agent-bin/`: preserve hooks, skill precedence and runtime launch behavior. |
| Terminal Pi and native exports | `runtime/core/agent-bin/pi`: TUI responsiveness and native export totals improve. Habitat's browser transcript and own usage projections are not replaced by Pi's HTML export. |
| Runtime trust and packaging | `internal/daemon/pi_runtime_linux.go`, `internal/host/release_closure_linux.go`, `scripts/core-runtime-build.py`: exact pin, digest and closure acceptance. |

Sources: upstream changes [U2–U5], product implementations [P1–P4].

## 4. New capabilities: proposals, not bump scope

**Optional conductor proposal: support Radius memberships in Habitat's provider UI.** The upstream announcement and default are new in this release, but Radius authentication/provider machinery already existed. A real product addition would require exposing the provider deliberately in model/credential helpers, adding a native sign-in flow and browser account/model presentation, testing token ownership, cancellation/refresh and unavailable/retired-model behavior, and keeping entitlement/provider terms visible. Do not copy the fullscreen promotional animation into the web UI or claim the dependency bump supplies this integration. [U2–U5; P2]

The model identity section, export correction, TUI improvements and MCP timeout need no new feature work. The upstream monorepo comparison also contains extensive **p4**, desktop-client, durable and pi-env features (subagents, kept terminals, file previews, backup restoration). Those are not new capabilities shipped by this coding-agent npm dependency; importing them would be separate architecture/product work, not a reason to expand this bump. [U3]

## 5. Evidence collected and limits

**Performed:** complete relevant source-tag diff inspection; published 1.9.0/1.9.1 tarball comparisons for all eight changed packages; SHA-512 and registry ECDSA checks; provenance subject/workflow inspection; baseline and candidate scratch lock resolution; target/native-dependency and product guard/patch inspection. Scratch resolution changed no repository input. [E1]

**Not performed:** full Sigstore trust-chain verification; native candidate execution or upstream test suites; amd64/arm64 core builds; mapped-UID acceptance; provider sign-in/model calls; final notice/manifest verification. These remain implementation/release evidence, not silently passing checks. No independent review model was used. No product file, pin or lock was changed by this research.

Report-only validation passed: `git diff --check` and `python3 scripts/validate-project-view.py` (17 pages valid).

## Sources

Upstream primary sources (registry metadata and tarballs fetched directly because the npm web page was unavailable):

- **U1 — Registry:** `https://registry.npmjs.org/@earendil-works%2fpi-coding-agent`, specifically `versions[1.9.0]`, `versions[1.9.1]`, `time` and `dist-tags`.
- **U2 — Release notes:** `https://github.com/earendil-works/pi/blob/v1.9.1/packages/coding-agent/CHANGELOG.md`; also the changelog inside the integrity-verified candidate tarball.
- **U3 — Complete source diff:** `https://github.com/earendil-works/pi/compare/v1.9.0...v1.9.1.diff`. The GitHub comparison JSON's file list is truncated at 300 files, so it was not treated as the complete diff.
- **U4 — Published coding-agent bytes:** `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.9.0.tgz` and `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.9.1.tgz`.
- **U5 — Sibling registry records and published bytes:** the same npm registry endpoints for `@earendil-works/pi-agent-core`, `pi-ai`, `pi-codemode`, `pi-mcp`, `pi-schema`, `pi-telemetry` and `pi-tui`, both exact versions; their `dist.tarball` URLs, manifests and unpacked distributions.
- **U6 — Authenticity metadata:** `https://registry.npmjs.org/-/npm/v1/keys` and `https://registry.npmjs.org/-/npm/v1/attestations/@earendil-works%2fpi-coding-agent@1.9.1`.

Product sources at the baseline commit:

- **P1:** `runtime/core/package.json`, `package-lock.json`, `artifact-lock.json`, `browser-lock.json`, `bridge-patch.json`; `runtime/core/AGENTS.md` and `runtime/profiles/AGENTS.md`.
- **P2:** the `internal/daemon/` implementations and fixtures named above, especially `pi_models_helper.mjs:20–65`, `context_detail_helper.mjs:29–35,78–90`, `pi_rpc_linux.go:287` and `process-extension.mjs`'s `before_agent_start` handlers.
- **P3:** `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`, `internal/host/release_closure_linux.go` and its tests.
- **P4:** `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”; named focused/native test implementations.
- **E1:** reproducible research measurements: fetch each exact registry/tarball pair, verify SHA-512 and registry signature, compare unpacked files; copy core's two npm inputs into separate disposable directories, resolve unchanged 1.9.0 and exact 1.9.1 with scripts disabled, and compare `packages` maps. The baseline lock was unchanged; the candidate's only dependency-entry changes were the eight listed above. Tarball lengths and registry `unpackedSize` values produce the size table.
