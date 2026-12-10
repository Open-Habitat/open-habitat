Verdict: needs-work

# pi-claude-bridge 0.12.0 → 0.13.3

Researched 2026-12-10 against product commit `02055d2f6c37324be3fb486aa44d098dc16b7fe5`. No runtime input was changed. Sources are numbered below; product paths refer to that revision.

## Recommendation

Take this release **with a context-detail correction**, not through the automatic mechanical-bump path. The package installs with the existing dependency graph, and the carried web-tools patch still applies. However, 0.13.0 changes the model's system prompt from selected portable Pi sections to **the whole Pi prompt**. Habitat still marks five sections as replaced and excludes their tokens. A pin-only update would make the Context page misdescribe what the model receives and undercount its instruction composition and estimated post-compaction size. This is a confirmed product adaptation requirement, not a speculative upstream regression. [U2, U3, P1]

Keep upstream's default Claude Code preset; do not silently select the new preset-off option or modify people's native settings. Correct the context accounting and its tests alongside the eventual bump. Optional capabilities below remain separate proposals.

## 1. Installability, requirements and supply chain

### Compatibility and behavior changes

Both package manifests require Node `>=20` and Pi AI/coding-agent peers `>=1.5.1`. Habitat locks Node **22.23.5** for both targets and Pi **1.9.0**, satisfying those declarations. The manifest differs only in its version; no executable entry point, dependency declaration, install lifecycle script, platform restriction or licence declaration changed. The new imports, including `ToolCallArgumentsStream` and the compatibility API registry, load successfully with the pinned Pi in the synthetic tests below. [U1, U3, P2, E1]

Important changes across the four releases:

- **0.13.0:** forwards the complete Pi system prompt, optionally without Claude Code's preset; stops a turn on a Claude Code rejection of an already-forwarded Pi tool call instead of hanging. A tool already started is not undone. Adds upstream's access-gated Mythos entries, sorted last. [U2, U3]
- **0.13.1:** streams partial tool arguments; preserves parent UI notifications when a headless child starts; fills missing quota-window utilization; changes bundled-Claude resume after a tool result to an inline transcript prompt instead of a stdin prompt. [U2, U3]
- **0.13.2:** resolves and caches the SDK's native executable; repairs stale transcript checkpoints; supports isolated direct `pi-ai` calls for one text user message without tools/history. Isolated summaries now report usage and load user Claude auth/routing settings, while safe mode suppresses skills, plugins, hooks and slash commands. This is a change from `settingSources: []` to `["user"]`, not merely a performance fix. [U2, U3]
- **0.13.3:** waits for MCP initialization before inline resume; repairs thinking-only and per-block-UUID resume boundaries; deduplicates quota warnings by process/window; disables Claude's synthetic token-countdown reminders. [U2, U3]

There is no declared engine/API-major migration, but the prompt and resume semantics are materially different. The new prompt digest also differs from 0.12.0's append-only digest: the first fresh query on an existing mirrored session will import history rather than reuse the old prompt unchanged. Later tool/rule changes included in Pi's prompt can also force an import, costing cache reuse and earlier thinking. Test abort/restart, compaction and tool-set changes; a successful install does not establish those behaviors. [U3: `index.ts`, `session-sync.ts`, README]

### Authenticity and release age

Registry observation on December 10: `latest` is **0.13.3**, published **2026-12-09 17:37:54.037 UTC**, approximately one day old; no deprecation marker was present. It was neither yanked nor superseded at inspection. The 0.12.0 publication was November 10. Repository metadata, maintainer list and publisher identity match between the two version records; no ownership change is visible in those records (not proof of all historical ownership events). [U1]

Both versions expose two npm registry signatures under key
`SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`.
All four verified cryptographically against the fetched registry key over `name@version:integrity`. Both downloaded tarballs matched their registry SHA-512 integrity values. These establish registry-byte authenticity, **not source-build provenance**. Neither version's `dist` advertises attestations; the candidate's npm attestation endpoint returned HTTP 404. No provenance attestation was available to verify. [U1, U4, E1]

Candidate tarball SHA-256:
`ff4deaff6e1d5d2af28cdd16b461fb137dc30d0da70c34a02a1ead4c01a2e87b`.
Registry `gitHead`: `a9a9b3a7a6dad7c7bb5603fa78c8484f0a2508a3`, compared with 0.12.0's `d8a03f06cb136287c92984935d6fd15758520e89`. The upstream compare reports 27 commits. GitHub's releases endpoint returned an empty list; the checked-in changelog, published package diff and commit comparison supplied release evidence instead. Changelog dates for 0.13.1/0.13.2 precede their npm publication dates; registry timestamps are used for release age. [U1–U3, U5]

### Dependencies and licensing

Direct requirements remain `cc-session-io ^0.4.1`, `@modelcontextprotocol/sdk ^1.29.0`, and exact `@anthropic-ai/claude-agent-sdk 0.3.321`. Habitat resolves the first two to 0.4.1 and 1.32.1. In disposable copies of **both** npm projects, changing only the bridge pin and resolving with scripts disabled changed only the root dependency entry and `node_modules/pi-claude-bridge`; all transitive package records remained identical. No new dependency or install script entered either lock. No dependencies are bundled inside the bridge tarball. [U1, U3, P2, E1]

The bridge's MIT LICENSE is byte-identical. Unchanged transitive locks preserve their existing licence records, including MIT for `cc-session-io`/MCP and the SDK's **`SEE LICENSE IN README.md`**, plus its native packages' **`SEE LICENSE IN LICENSE.md`**. The installed native licence reserves rights and refers to Anthropic's legal agreements: the native Claude executable is not made MIT by the bridge. The SDK and its embedded/bundled code remain the exact existing 0.3.321 bytes; this bump introduces no new licence delta, rather than newly qualifying the entire proprietary dependency. Preserve the existing notices. [U3, U6, P2, E1]

### linux-amd64 and linux-arm64

The bridge is TypeScript/assets, with no native module, installation download hook or per-architecture bridge tarball. Its package changes from **253,657 to 251,278 compressed bytes**, **442,250 to 434,799 unpacked bytes**, and 31 to 29 files: reductions of 2,379 and 7,451 bytes respectively. These are package measurements, **not** predictions of final `core.tar.gz` size. [U1, U3, E1]

Both targets still obtain the same SDK 0.3.321 native packages through npm's optional platform dependencies: Linux x64 and arm64 glibc packages for the Ubuntu builders (musl variants also remain in the cross-platform lock). Registry unpacked sizes of the glibc packages are **341,910,621 bytes (x64)** and **341,501,965 bytes (arm64)**, unchanged by this bump. Their metadata specifies the matching CPU, Linux and glibc, with no lifecycle scripts. The new resolver searches the SDK-relative architecture package and caches its path, with a libc check only when both Linux variants resolve. Native executable discovery on each real target remains a build/smoke obligation. [U3: `cc-child.ts`, U6, P2, P3]

## 2. Required product changes and regeneration

### Confirmed blocker: context truth

`internal/daemon/context_detail_helper.mjs:29–32` treats every `claude-bridge` conversation as `claude_code` and declares `preamble`, `tools`, `rules`, `docs`, and `cwd` replaced. At lines 79–83 it emits `replaced: true` and subtracts them from `parts.instructions`; the latter also feeds `next.estimated_tokens_after`. Upstream 0.13.3's `transcript.ts` instead uses Pi's `getSystemMessageText`, and `index.ts` appends that entire text by default. [P1, U3]

Update that accounting and `TestContextDetailIsPisOwnReading` in `internal/daemon/context_detail_linux_test.go`, which currently explicitly requires replaced sections. Align `web/src/components/ContextPage.fixtures.ts`, the `ContextPage.tsx` interpretation, and affected Finnish/English copy in `web/src/text/contextPage.ts`. The preset is additional, unmeasured Claude context by default, not a replacement for Pi sections. For the optional native preset-off setting, do not assert presence of a Claude preset merely from the provider id: either obtain authoritative configuration evidence or represent that uncertainty. No gateway/daemon authority move is needed. [P1]

### Bump checklist

| Input/output | Required treatment |
| --- | --- |
| `runtime/core/package.json`, `package-lock.json` | Raise to 0.13.3; regenerate lock with `--package-lock-only --ignore-scripts`; preserve unrelated resolutions. |
| `internal/daemon/pi-device-test/package.json`, `package-lock.json` | Same pin/lock change so device checks exercise shipped bytes. |
| `internal/host/release_closure_linux.go` and `_test.go` | Raise the exact bridge version in the accepted core npm map and matching fixture from 0.12.0. SDK stays 0.3.321. |
| `runtime/core/bridge-patch.json` | **Keep** the existing patch: its exact old text matches once in 0.13.3. No upstream `builtinTools` option replaces it. It gates WebSearch/WebFetch through Habitat's turn-mode symbol and affects the provider query, not isolated summaries. |
| `runtime/core/artifact-lock.json` | **No input SHA-256 change**: bridge is npm-locked, not an artifact-lock entry; Node, Taskfleet and workmux are unchanged. |
| Rust crate/licence records and Go binary notices | **No regeneration** for unchanged binaries; do not churn unrelated component pins. |
| `runtime/core/browser-lock.json`, browser profile/browser/web locks | **No browser revision or dependency change** required by this bridge bump. |
| Built core records/notices | Rebuild for both targets. The builder copies licences/package metadata and regenerates component/file SHA-256s, inventory, archive sizes and `artifact.json`. The patched bridge source must be inventoried, not its unpatched digest. |
| Release manifest | Generate fresh target-specific `release.json` and its digest from the new archive descriptors. Never reuse an old core archive after changing these inputs. |

Sources: `runtime/core/{package.json,package-lock.json,bridge-patch.json,artifact-lock.json,browser-lock.json}`, `internal/daemon/pi-device-test/package*.json`, `internal/host/release_closure_linux{,_test}.go`, `scripts/core-runtime-build.py`, `scripts/build-core-runtime.sh`, and the runtime-archive section of `docs/operations.md`. [P2, P3]

### Checks for the eventual implementation

- Run the pinned-Pi device suite, particularly `bridge-tools.test.mjs`, `turn-modes.test.mjs`, `models.test.mjs`, and `claude-default.test.mjs`. Add coverage of approval-mode web-tool suppression and resumed/rewritten turns if existing bridge cases do not cover the new path: today's two bridge tests override the Claude executable and therefore **do not exercise bundled-Claude inline resume**. [P4, E1]
- Run focused daemon tests covering context detail, native recaps/title selection and process lifecycle; update the context-detail negative oracle so a return to the obsolete replacement assumption fails. Run the affected Context page component tests and focused browser context journey after changing its representation. [P1, P4, `TESTING.md`]
- Run `python3 scripts/test-profile-runtime-build.py` and host `TestReleaseClosure`, `TestReleasePlatformPackages`, `TestReleaseExecutableArchitecture`, `TestReleaseNPMLockCPU`, and `TestHostReleasePlatform`. [P3, `TESTING.md`]
- Build `scripts/build-core-runtime.sh --target linux-amd64` and `--target linux-arm64` with separate new absolute output directories on native builders. Verify each using `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`, then the target-matched manifest/closure verifier. Check the actual SDK executable launches and abort/restart/compaction retains tools. The mock tests alone are not release qualification or provider-access evidence. [P3, `TESTING.md`, `docs/operations.md`]

## 3. Product features touched

- **Claude subscription selection/sign-in and native defaults:** `internal/daemon/pi_device_linux.go`, `pi_models_helper.mjs`, and `runtime/core/agent-bin/pi` load/register the bridge; its new gated model rows can reach the picker. Existing native choices must survive. [P2, P4, U3]
- **Conversation execution, tool approval and web search:** `internal/daemon/process-extension.mjs`, the runtime launcher and `bridge-patch.json`; partial tool arguments, rejection/error handling, resumed tools and built-in web tools meet here. [P2, P4, U3]
- **Context inspection and compaction estimates:** `context_detail_helper.mjs`, `context_detail_linux.go`, `context_detail_linux_test.go`, `web/src/components/ContextPage.tsx` and its fixtures/text; this is the required adaptation above. [P1]
- **Background summaries, conversation titles and workspace icon suggestions:** `recap_linux.go`, `title_linux.go`, `workspace_icon_suggest_linux.go`, and `background-model.mjs` use the shipped provider. Isolated-query auth, cancellation and token accounting changes warrant focused checks; new direct-call support does not by itself require rewriting these callers. [P4, U3]
- **Resumed history and native Claude process association:** `history_blocks_linux.go` and bridge-session lookup in `process-extension.mjs`. Upstream's session-store location/registry contract is unchanged, but transcript boundary and copy semantics changed. [P4, U3]

## 4. Optional capabilities — conductor proposals only

1. **Pi-only system prompt:** expose or document native `provider.systemPromptPreset: false` only as a deliberate opt-in. Product work would include truthful context attribution for both settings and tests of prompt/skills/tool behavior. Do not write people's settings as part of the bump. [U2, U3, P1]
2. **Isolated direct Claude text queries:** the newly registered `pi-ai` provider can support a future one-shot summarizer without a conversation session. A caller must enforce the one-text-message/no-tools/no-history restriction, propagate cancellation, and account for usage; avoid replacing working native callers without a need. [U2, U3]
3. **Access-gated model presentation:** upstream conditionally clones Mythos 5.1/5.2 entries from corresponding Fable catalog entries and advertises 1M context. Treat this as upstream catalog behavior, not independently verified entitlement. An improved picker could explain restricted access and handle refusal without selecting those models by default. [U2, U3, P4]
4. **Richer quota feedback/streaming previews:** the upstream utilization fallback and incremental argument parser provide better inputs. Any new browser UI should consume native events, prove partial-argument handling and window resets, and avoid constructing another quota authority. No such UI is required to bump. [U2, U3]

Do **not** adopt the README's suggested `CLAUDE_CODE_ENTRYPOINT` quota workaround. Upstream explicitly leaves it opt-in and reports uncertainty about provider policy; this research neither validates that policy nor proposes changing request identity. [U3: README]

## 5. Evidence and limits

**E1 — performed in disposable scratch, with only this report written in the repository:**

- Fetched registry metadata, public registry keys, both package tarballs, pinned-commit changelog and GitHub comparison; verified SHA-512 bytes and registry signatures; compared every published package file. MIT licence unchanged; carried patch matches exactly once.
- Regenerated core and device-fixture locks in copies with lifecycle scripts disabled. Each changed only the root bridge requirement and bridge package record; no transitive drift.
- Installed the candidate fixture without lifecycle scripts. Downloaded Node 22.23.5 x64 and verified it against the repository's artifact-lock SHA-256.
- With that Node, ran copied `bridge-tools.test.mjs`, `models.test.mjs`, and `claude-default.test.mjs` against Pi 1.9.0/bridge 0.13.3: **8 tests passed, zero skipped**. Some test titles still say Pi 1.3; their actual installed manifest/lock is 1.9.0. The bridge cases prove owner-call single execution and participant-call blocking through Pi, plus built-in web tools on/off, using a synthetic Claude executable. They do not prove the actual Claude service, gated-model access, built-in WebSearch execution, inline resume, distinct-UID isolation or arm64 execution.
- Report validation: `python3 scripts/validate-project-view.py` and `git diff --check`.

No full runtime archive, upstream live-API suite, full product gate or arm64 native run was performed. No new issue, pin, lock, settings or product-code change was made. The observed context-model mismatch is sufficient for `needs-work`; absence of provenance alone is not being treated as a newly introduced regression.

## Sources

Public upstream sources fetched on 2026-12-10:

- **U1 — npm packument and version records:** `https://registry.npmjs.org/pi-claude-bridge`; candidate page: `https://www.npmjs.com/package/pi-claude-bridge/v/0.13.3` (metadata came from the registry, not the package-page renderer).
- **U2 — immutable changelog:** `https://raw.githubusercontent.com/elidickinson/pi-claude-bridge/a9a9b3a7a6dad7c7bb5603fa78c8484f0a2508a3/CHANGELOG.md`.
- **U3 — published package sources:** `https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz` and `https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.13.3.tgz`; full extracted-file diff, particularly `package.json`, `LICENSE`, `README.md`, `src/{index,transcript,config,cc-child,models,session-sync,session-transcript,rate-limit}.ts`.
- **U4 — registry verification material:** `https://registry.npmjs.org/-/npm/v1/keys`; `https://registry.npmjs.org/-/npm/v1/attestations/pi-claude-bridge@0.13.3` (404).
- **U5 — upstream comparison/releases:** `https://api.github.com/repos/elidickinson/pi-claude-bridge/compare/d8a03f06cb136287c92984935d6fd15758520e89...a9a9b3a7a6dad7c7bb5603fa78c8484f0a2508a3`; `https://api.github.com/repos/elidickinson/pi-claude-bridge/releases`.
- **U6 — unchanged SDK metadata/licences:** `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-x64/0.3.321`; `https://registry.npmjs.org/@anthropic-ai%2fclaude-agent-sdk-linux-arm64/0.3.321`; npm-integrity-locked SDK `README.md` and x64 native package `LICENSE.md` inspected in the disposable fixture.

Product source groups at the revision above:

- **P1:** `internal/daemon/context_detail_helper.mjs`, `context_detail_linux{,_test}.go`; `web/src/components/ContextPage{.tsx,.fixtures.ts,.test.tsx}`; `web/src/text/contextPage.ts`.
- **P2:** `runtime/core/` npm/artifact/browser locks, `bridge-patch.json`, `agent-bin/pi`; `internal/daemon/pi-device-test/package{,-lock}.json`; `internal/host/release_closure_linux{,_test}.go`.
- **P3:** `scripts/{build-core-runtime.sh,core-runtime-build.py,test-profile-runtime-build.py}`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md` (Build and verify runtime archives).
- **P4:** daemon provider/summary/process/history paths named in section 3 and device tests named in E1.
