Verdict: needs-work

# pi-claude-bridge 0.12.0 → 0.13.2

Research date: 2026-12-02. Product baseline: `d8a5157a4b96b6cff50ed30d6d169f99010b7569`.

**Recommendation:** take the release with a focused context-view correction, not through the automatic mechanical-bump path. The package requirements and dependency closure remain compatible, and the carried web-tools patch still matches exactly once. However, 0.13.0 changed what instructions Claude receives: it forwards Pi's whole system prompt. Habitat still subtracts several of those sections and tells the person they were replaced. That is a concrete product mismatch, not merely a precaution about a minor version. No supply-chain reason to hold the release was found in the checks below. [U1–U4, P1]

## 1. Installability, changes and supply chain

### Requirements and behavior

Both published manifests require Node `>=20` and Pi AI/coding-agent peers `>=1.5.1`. The actual core pins are Node **22.23.5** for both targets and Pi **1.5.2**, so they meet those declarations. The generic testing guide's Node 22.23.2 is not the shipped Node pin. The SDK remains exactly `0.3.321`, whose declared Node requirement is `>=18.14.0`. No new engine, OS or CPU requirement appears in the bridge manifest. [U1, U2, U5; `runtime/core/{package.json,artifact-lock.json}`]

The published package manifests differ only in their version. This is nevertheless a behavior-changing upgrade:

- **0.13.0:** removes prompt capture/projection and forwards all rendered Pi prompt sections, including tools, rules, documentation and context. The default still prepends Claude Code's preset; new `provider.systemPromptPreset: false` (also `null` in the implementation) disables that preset. Invalid values now fail config loading. Prompt digests include both the full prompt and preset setting, so existing sessions can require a fresh history import; tool-set/rules changes also invalidate that digest. This can cause a cache miss and loss of earlier thinking during import, as upstream documents.
- **0.13.0:** Claude-side tool rejection ends the query instead of hanging. A Pi tool already started is not undone; Claude permission hooks are not a replacement for Pi-side permission enforcement. Unknown/wrong-case tool names are ignored rather than dispatched. Adds access-gated Mythos 5.1/5.2 models when their Fable counterparts exist in Pi's catalog.
- **0.13.1:** incremental tool-argument rendering, parent UI preservation with headless children, fuller rate-limit utilization headers, and removal of the spurious no-response reply when resuming after tool results. The resume fix uses an inline prompt written into a new transcript for the bundled Claude binary; an explicitly configured alternative binary retains the stdin path.
- **0.13.2:** resolves and memoizes the bundled Claude executable to avoid repeated Linux SDK probing; drops stale `last-prompt` records when copying transcript prefixes; registers a direct Pi-AI API provider for isolated single-text-user-message calls without tools/history. Isolated summary/direct calls now report usage and load user Claude auth/routing settings, while requesting safe mode and disabling slash commands. Already-aborted calls do not launch Claude.

These are confirmed in the published source diff, not inferred only from the changelog. In particular, `src/session-store.ts` is unchanged, while `src/session-transcript.ts` and the session synchronization in `src/index.ts` change. The upstream changelog dates 0.13.2 **November 30**, whereas npm published it **December 1, 2026 at 04:31:06.453 UTC**; those are different events, not conflicting release timestamps. [U1–U4]

### Dependency and licence closure

All three direct requirements are unchanged: SDK `0.3.321`, `cc-session-io ^0.4.1`, MCP SDK `^1.29.0`. A scratch-only lock regeneration starting from the product's lock changed **only** the root bridge requirement and `node_modules/pi-claude-bridge`; all transitive package records stayed identical. The existing lock resolves cc-session-io to 0.4.1 and MCP SDK to 1.32.1. Preserve that narrow change rather than refreshing the dependency graph wholesale. [U1, U2; scratch lock comparison against `runtime/core/package-lock.json`]

The bridge's MIT LICENSE is byte-identical between tarballs. Neither release declares bundled dependencies or contains a bundled `node_modules` tree. There are no install/preinstall/postinstall/prepare scripts; the declared scripts are developer tests/typechecking. The unchanged cc-session-io and MCP SDK lock records are MIT. **The archive is not wholly MIT:** the unchanged Claude Agent SDK declares `SEE LICENSE IN README.md`, and its platform packages declare `SEE LICENSE IN LICENSE.md`; the SDK README points to its supplied commercial terms. Retain the supplied notices and platform licence files. No legal re-interpretation or new redistribution permission is inferred from this bump. [U1, U2, U5; `runtime/core/package-lock.json`; `scripts/core-runtime-build.py`]

### Registry and publisher evidence

On the research date npm's `latest` was **0.13.2**, with no deprecation marker on either examined version. It is roughly one day old, so field exposure is limited. The version metadata retains the same repository, maintainer list and publisher identity; no identity strings are reproduced here. Metadata equality is not an audit of account control. [U1, U2]

Both downloaded tarballs matched their registry SHA-512 integrity values. Both versions advertise two registry signatures under key ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`; both signatures for each version verified against the npm public key over `name@version:integrity`. The duplicate signatures are not independent provenance. Neither version's `dist` metadata advertises an attestation; there is **no verified source-build provenance** in this evidence. Registry signatures authenticate registry package metadata, not that the tarball was built from its claimed Git commit. [U1, U2, U6; local Node crypto verification]

Candidate integrity:

```text
sha512-I5NJLDxUu/KTjLngeAxhvG+hKYXHh0gtoEzO5xhxqRc/MuP5BxRpnz52Q3RTZxtRcYiWN89VBj2a0+gc+huRHw==
```

The npm `gitHead` values are `d8a03f06cb136287c92984935d6fd15758520e89` (0.12.0) and `bc46bc86459a00a93d9486d5d2626d64345af0c0` (0.13.2). These identify the source references used below, not an attested build relationship. [U1, U2]

### Both archive targets

The bridge itself is TypeScript plus assets, with no native addon or platform download script. Its compressed npm tarball shrinks from **253,657 to 250,019 bytes**; registry unpacked size shrinks from **442,250 to 431,357 bytes**, and file count from 31 to 29. The removed files are `src/agents-md.ts` and `src/prompt-capture.ts`. This same bridge payload applies to `linux-amd64` and `linux-arm64`; it does not introduce another target artifact. These are package sizes, **not measured complete core-archive sizes**. [U1, U2; downloaded tarball comparison]

The existing SDK supplies the native executables. Its unchanged 0.3.321 registry metadata reports these unpacked sizes:

| SDK platform package suffix | Unpacked bytes | libc |
| --- | ---: | --- |
| `linux-x64` | 341,910,621 | glibc |
| `linux-arm64` | 341,501,965 | glibc |
| `linux-x64-musl` | 328,367,267 | musl |
| `linux-arm64-musl` | 325,809,003 | musl |

All are already present in the npm lock's optional graph; the bump changes none of their versions or integrity values. The Ubuntu builds need their native architecture and glibc execution path. The new resolver searches both Linux variants relative to the SDK and probes libc only if both resolve. Do not equate lock membership with installed files: check the resulting target inventory and executable selection in each native build. No new native compilation, per-target download or SDK-size increase is implied by the observed lock diff. Neither native archive was built in this research run. [U4, U5; `scripts/build-core-runtime.sh`; `TESTING.md`]

## 2. What the bump must include

### Required product adaptation

`internal/daemon/context_detail_helper.mjs` sets `replaced` for `preamble`, `tools`, `rules`, `docs` and `cwd` whenever the model provider is `claude-bridge`, excludes those tokens from `parts.instructions`, and uses that subtotal for the next-compaction estimate. With 0.13.2 those sections actually reach Claude. `TestContextDetailIsPisOwnReading` explicitly asserts the old subtraction. `ContextPage` renders the replacement label and `web/src/text/contextPage.ts` explains the obsolete prompt substitution in both languages. [P1; U3, U4]

Correct those calculations, fixtures and explanations together. Distinguish the Pi prompt, which is now forwarded whole, from the additional Claude preset whose bytes are not in the Pi transcript. Also account honestly for a person's `systemPromptPreset: false`: provider name alone cannot establish that the preset was present. Avoid claiming historical or current preset measurement from a setting that the transcript did not record. The simplest acceptable UI may state that the additional preset is unmeasured/conditional rather than introduce new stored state. If implementing accurate per-turn attribution requires a contract change, start in `contracts/v1/` and regenerate both consumers; a text/calculation correction alone need not add a wire field. [P1; `AGENTS.md`; U4]

### Pins, locks and records

- Raise `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with `--package-lock-only --ignore-scripts`. Keep the SDK and unrelated pins unchanged; review resolved URL, integrity and the narrow diff.
- Raise `internal/daemon/pi-device-test/package.json` and its lock too, so the pinned-runtime tests exercise the candidate rather than 0.12.0.
- Update the bridge version accepted in `internal/host/release_closure_linux.go` and its fixture in `internal/host/release_closure_linux_test.go`. `CoreAgentTools` concerns the unchanged native tools, not this npm package.
- **Do not regenerate unrelated locks:** `runtime/core/artifact-lock.json` contains Node and Rust tools, not the bridge tarball; its upstream SHA-256s, Rust Cargo/crate licence records and Go-binary notices do not change. `runtime/core/browser-lock.json`, the browser profile lock and `web/package-lock.json` do not need a bridge-only change.
- Rebuild core archives for both architectures. The builder retains upstream notices, hashes patched files, emits component/file inventories and seals a new archive. Regenerate `artifact.json` and the release manifest/archive SHA-256s from those bytes; do not reuse an old core archive or hand-edit generated digests. The complete release descriptor must still include integrations even if that archive's bytes are unchanged.

Sources: `runtime/core/AGENTS.md`, `scripts/core-runtime-build.py`, `scripts/build-core-runtime.sh`, `internal/host/release_closure_linux{,_test}.go`, `TESTING.md`, `docs/operations.md` (Build and verify runtime archives).

### Carried patch and focused proof

The exact `old` fragment in `runtime/core/bridge-patch.json` occurs **once** in both published versions. It still patches the provider query, not isolated summaries. No `provider.builtinTools` option was added in the candidate; do not drop the patch. It must keep WebSearch/WebFetch off in restricted turns, since they bypass Pi dispatch. [U2, U4; `scripts/core-runtime-build.py`; `runtime/core/bridge-patch.json`]

For the implementation:

1. Run the updated pinned fixture's `models.test.mjs`, `bridge-tools.test.mjs`, `bridge-transcript.test.mjs`, and affected turn-mode, background-model/recap/title tests. Extend assertions where needed for the full prompt and new direct-call route; verify Pi tools remain blocked/approved through `tool_call`, and isolated calls remain tool-free. The bridge-tools fixture explicitly overrides the Claude executable, so it **does not** prove the new bundled-binary resolver or inline-resume path.
2. Run focused Go checks for `./internal/daemon` and `./internal/host` through `scripts/test-focused.sh`, including corrected context detail, model discovery/login, RPC deltas, transcript repair and release closure. Run ContextPage component tests and the affected context-view browser specs through the focused runner; use contract drift checks if the wire changes.
3. Build `scripts/build-core-runtime.sh --target linux-amd64 OUTPUT` and its arm64 equivalent on native builders. Run `TestReleaseClosureBuiltCore` with `OH_CORE_ARTIFACT_DIR` for each output, plus architecture/CPU and normal closure tests. Exercise bundled Claude selection, restart/tool-result continuation, compaction and cancellation in disposable synthetic sessions on both targets. A stand-in CLI test alone is insufficient for the new transcript-resume behavior.
4. Check the manifest closure using `cmd/runtime-release` as the operator guide describes. Full clean-gate/release qualification belongs to the integrated release, not to this research report.

These are required follow-up checks, **not claimed passes**. [P2; `TESTING.md`; U4]

## 3. Product features touched

| Feature | Product paths and effect |
| --- | --- |
| Claude subscription conversations and agent launch | `runtime/core/agent-bin/pi`, `internal/daemon/pi_device_linux.go`: load the bridge; prompt composition, executable startup and error behavior change. |
| Context page and compaction forecast | `internal/daemon/context_detail_helper.mjs`, `context_detail_linux_test.go`, `web/src/components/ContextPage{.tsx,.fixtures.ts,.test.tsx}`, `web/src/text/contextPage.ts`: required correction above. |
| Web search and restricted turns | `runtime/core/bridge-patch.json`, `internal/daemon/process-extension.mjs`, `pi-device-test/bridge-tools.test.mjs`: carried patch and Pi permission boundary. |
| Resume, fork, rewind and damaged-transcript recovery | `internal/daemon/process-extension.mjs` (`bridgeTranscriptFor`, `guardBridgeTranscript` and shared session registry), `pi-device-test/bridge-transcript.test.mjs`: upstream prefix copying and prompt digests change; durable store format is unchanged. |
| Model picker and Claude defaults | `internal/daemon/pi_models_helper.mjs`, `claude_login_linux.go`, `pi-device-test/models.test.mjs`: catalog can gain access-gated models; listing is not proof of entitlement. |
| Background titles, recaps and icon suggestions | `internal/daemon/title-helper.mjs`, `recap-extension.mjs`, `icon-helper.mjs`, their Go launchers: bridge registration and isolated query auth/usage/cancellation matter. |
| Tool previews and completion errors | `internal/daemon/pi_rpc_linux.go`, `pi_rpc_linux_test.go`: argument deltas become useful before JSON completion; rejection must still surface as an error without duplicate tool execution. |

Sources: named product files at the baseline and U3–U4. This is an impact map, not a claim that every row requires new product code.

## 4. Optional capabilities — separate proposals

- **Prompt-preset control:** upstream now supports Pi-only instructions. A product control would need native user-config read/write ownership, validation, an explanation of the cache/rebuild effect, and correct context reporting. Do not silently write a person's bridge configuration or change the default during a bump.
- **Direct extension one-shot calls:** isolated `complete()`/`stream()` calls can use bridge models without a live conversation. Consider simplifying existing special handling only after comparing its model selection, budget, cancellation and credential behavior. Upstream supports one text user message with no tools or history, not a general subagent conversation API.
- **Access-gated model UX:** Mythos entries can arrive automatically through catalog discovery. A useful separate feature would explain unavailable entitlement and preserve a working default after a refusal, rather than advertise access to everyone. No new model pin or default selection is necessary for the bump.

Sources: U3–U4 and the product helpers listed above. These proposals are not implementation authorization and were not filed as new issues.

## 5. Evidence and limits

Performed: registry metadata inspection; bounded downloads of both package tarballs and the commit-pinned changelog; SHA-512 and registry-signature verification; complete published-package diff; byte comparison of LICENSE; exact-once patch match; SDK/platform registry inspection; scratch-only npm lock regeneration (`npm 10.9.8`, Node 22.23.2) with install scripts disabled. The lock probe did not install or execute the candidate. `python3 scripts/validate-project-view.py` passed (14 pages); the staged report passed `git diff --cached --check`. No issue metadata changed, so no issue-metadata doctor check was required.

Not performed: upstream unit/integration suites, actual candidate Pi import, native archive builds, live model calls, installed-user or two-architecture execution. Source evidence establishes the context-view mismatch without asserting an observed live failure. Registry metadata and unchanged dependency locks do not prove absence of malicious code or all transitive vulnerabilities.

**Decision:** `needs-work` because the product's context explanation and token accounting must adapt. Preserve the existing preset default and web-tools policy; implement that bounded adaptation and qualify the runtime before raising the pin. No parent decision or timeout-default decision was needed for this research conclusion.

## Sources

- **U1:** [npm full registry metadata](https://registry.npmjs.org/pi-claude-bridge), [0.12.0 metadata](https://registry.npmjs.org/pi-claude-bridge/0.12.0), [0.13.2 metadata](https://registry.npmjs.org/pi-claude-bridge/0.13.2). Retrieved 2026-12-02; metadata includes publication times, dependency declarations, dist integrity/signatures and Git heads.
- **U2:** Published npm artifacts: [0.12.0 tarball](https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.12.0.tgz), [0.13.2 tarball](https://registry.npmjs.org/pi-claude-bridge/-/pi-claude-bridge-0.13.2.tgz). Compared all files, including manifests, LICENSE and runtime source.
- **U3:** [Changelog at candidate Git head](https://github.com/elidickinson/pi-claude-bridge/blob/bc46bc86459a00a93d9486d5d2626d64345af0c0/CHANGELOG.md), sections 0.13.0–0.13.2.
- **U4:** [Source comparison](https://github.com/elidickinson/pi-claude-bridge/compare/d8a03f06cb136287c92984935d6fd15758520e89...bc46bc86459a00a93d9486d5d2626d64345af0c0); candidate `src/{index,config,cc-child,transcript,session-transcript,models,query-state,rate-limit}.ts` and README. Findings were checked against the actual npm tarball source diff, not an unpinned main branch.
- **U5:** [SDK 0.3.321 registry metadata](https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/0.3.321), its downloaded README, and registry metadata for `@anthropic-ai/claude-agent-sdk-linux-{x64,arm64}{,-musl}@0.3.321` (same registry endpoint pattern).
- **U6:** [npm registry public keys](https://registry.npmjs.org/-/npm/v1/keys), used for the signature checks.
- **P1:** Product context implementation and test: `internal/daemon/context_detail_helper.mjs` (provider-derived `replaced` set, instructions sum and forecast), `internal/daemon/context_detail_linux_test.go` (`TestContextDetailIsPisOwnReading`), `web/src/components/ContextPage.tsx`, `web/src/text/contextPage.ts`.
- **P2:** Product native fixtures: `internal/daemon/pi-device-test/bridge-tools.test.mjs`, `bridge-transcript.test.mjs`, `models.test.mjs`; release rules and commands in `TESTING.md`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `scripts/AGENTS.md`, and `docs/operations.md`.
