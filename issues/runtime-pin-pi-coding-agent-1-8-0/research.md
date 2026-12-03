Verdict: safe-to-bump

# Pi 1.5.2 → 1.8.0 runtime research

Assessed on 2026-12-03 against product commit `928a7ba0e22a893d82fc454ac8a3c3befe35d477`. This is a recommendation for a mechanical dependency update, **not release qualification**. Include the exact-version guards and SDK test fixture in that update; changing only `runtime/core/package.json` would make the daemon reject the runtime. No required product behavior or wire-contract adaptation was found. New feature proposals below are separate work.

## 1. Installability and supply chain

### Release identity and requirements

The npm registry's `latest` was **1.8.0**, published **2026-12-03 12:40:45.354 UTC**; it was approximately six minutes old at the first registry observation (12:46 UTC). It was available, not marked deprecated, and not superseded at that observation. Its very short release age means there is essentially no field-soak evidence. The previous pin was published on November 10. Repository coordinates and the three-entry maintainer set in the two version records are identical. These observations do not establish an absence of future regressions. [U1]

Both versions require **Node >=22.19.0**. The actual core lock pins **22.23.5**, not the older version still mentioned in `TESTING.md`; it satisfies the requirement. The changed resolved dependencies also accept that Node version. The package's executable and SDK export remain `dist/bundle/cli.js` and `dist/index.js`, matching `internal/daemon/pi_runtime_linux.go`. A scratch lock resolution and script-disabled install succeeded, and native focused tests passed on digest-verified Node 22.23.5. [U1, U2; `runtime/core/artifact-lock.json`]

### Breaking and behavior changes

The published changelog includes **1.6.0, 1.6.1, 1.7.0 and 1.8.0**; omitting 1.6.1 would miss a settings migration. Inspection of the published files and product consumers gives this disposition: [U2, U3]

| Upstream change | Open Habitat consequence |
| --- | --- |
| 1.6.0 TUI `render()` returns readonly/cached arrays | No product extension mutating those arrays was found. Browser rendering is not Pi's TUI; personal terminal extensions may need their own updates. |
| 1.6.1 replaces `showCacheMissNotices` and its getter/setter with `notices.*`, migrating saved values | Product code does not call the removed methods. Keep the native migration; do not rewrite people's settings. |
| 1.7.0 removes install telemetry setting/API and `PI_TELEMETRY` | No product caller of the removed APIs was found. |
| 1.8.0 changes Windows `getShellConfig()` command transport | Neither supported Linux target uses Windows bash.exe. |
| 1.8.0 `SessionManager.open(path)` defaults future new/fork/clone storage to the session cwd, not the opened file's parent | The product's direct caller, `session_name_helper.mjs`, renames the opened file and creates no child session. The controller resumes the selected file explicitly. No product dependency on implicit parent-folder child storage was found. Test moved-cwd/native history when bumping. |
| 1.8.0 renames chat-completions image API to `openrouter-chat-images`; `openrouter-images` now means POST `/images` | No product-owned model entry uses the old API name. Upstream migrates model-store entries, but people maintaining custom image entries in `models.json` must change those themselves. |

Other observable changes are intentional upstream fixes, not a byte-identical runtime: `find` patterns containing `/` become relative to their search directory; `pi.exec` reports signal exit status correctly; failed full-output saves become structured bash errors rather than crashes; provider defaults/catalogs change; retries, thinking signatures and caching are corrected. `after_provider_response` now also covers errors/retries on additional providers. The product does not register that hook. [U2; repository searches across `internal`, `runtime`, `web`]

The actual distributed-file comparison found **no change to `dist/modes/rpc/rpc-types.d.ts` or `dist/modes/json-event.js`**. RPC implementation changes subscribe before extension binding, stop double-binding on session replacement, and report new diagnostics on stderr rather than contaminating protocol stdout. Session-manager changes defer directory creation to persistence and avoid quadratic line scanning. These matter to startup, history and companion events even though the wire declarations did not change. The GitHub compare reports 2,632 commits but returns only 300 files; this assessment used extracted npm artifacts for these focused diffs rather than treating that truncated API listing as a complete review. [U2, U3]

### Dependencies, scripts and licences

A scratch copy of the existing core manifest/lock, changing only the Pi dependency and running npm 10.9.8 `install --package-lock-only --ignore-scripts --no-audit --no-fund`, resolved 230 non-root package records versus 229 before. Changes were:

- Eight Pi packages, including schema and telemetry, move 1.5.2 → 1.8.0. `pi-schema` becomes a direct coding-agent dependency but was already in the installed graph; it is not an unfamiliar new publisher.
- `undici` 8.12.3 → 8.12.4, `minimatch` 11.0.3 → 11.0.9 and `cross-spawn` 7.0.6 → 7.1.2. Upstream identifies security fixes in all three.
- `@google/genai` 2.21.0 → 3.6.1, `openai` 7.19.0 → 7.59.0, `ws` 8.22.0 → 8.23.1 and `@types/node` 26.6.5 → 26.6.11.
- One additional nested `@aws-sdk/credential-provider-node` 3.972.82 under `pi-ai`; the existing top-level AWS dependency remains. This is the only added lock path, not a new unrelated toolchain.

Sources: [U1, U2, U5] and the scratch resolution compared with `runtime/core/package-lock.json`. These are observed resolution results, not a request to refresh unrelated ranges indiscriminately.

The top-level licence remains **MIT**. Changed existing lock entries retain their licence expressions: MIT for Pi/cross-spawn/undici/ws/types, Apache-2.0 for Google/OpenAI, and BlueOak-1.0.0 for minimatch. The added AWS entry declares Apache-2.0. No new declared licence family was introduced by this resolution. The unchanged Claude bridge/SDK retains its own terms; this is not a blanket MIT bundle. [U1, U5; existing core lock]

Bundling needs care: upstream ships both the unbundled SDK and a bundled CLI. Its bundler uses `legalComments: "none"`; neither extracted coding-agent tarball supplies a top-level LICENSE/NOTICE. Thus the coding-agent manifest's MIT field alone does **not** license all embedded third-party code. The product ships the dependency graph alongside it and inventories each package's supplied notices or SPDX manifest via `scripts/core-runtime-build.py`; retain that complete inventory, including the updated Google/OpenAI/AWS licences. No independent exhaustive embedded-code licence audit was performed, and no new bundled-licence exception was discovered. [U2, U5, U6]

There is no coding-agent `preinstall`, `install` or `postinstall` in either version; `prepublishOnly` is a publisher build step. The resolved graph adds no install hook: protobufjs's existing hook remains, while the old Google package's install-hook marker disappears. Core builds continue using `npm ci --ignore-scripts`; do not enable scripts to perform the bump. [U1, U5; `scripts/build-core-runtime.sh`]

### Authenticity evidence

- Downloaded both npm tarballs and verified their SHA-512 bytes against registry integrity values.
- Verified both registry signatures supplied for each version with npm's published registry key. Both versions use the same key ID.
- Fetched the candidate's attestation: its SLSA v1 statement names upstream commit `867444aa64f64a5dd69efe74a620530fa5fd37ea`, tag `v1.8.0`, workflow `.github/workflows/build-binaries.yml`, and a GitHub-hosted Actions builder. The attestation subject digest matches the downloaded candidate.
- Ran `npm audit signatures` on the scratch-installed candidate core graph: **222 packages with verified registry signatures, 53 with verified attestations, exit 0**. This does not claim that every dependency has provenance, nor is it a vulnerability audit or source-code safety proof.

Sources: [U1, U4, U7] and the executed npm verification.

### Both archive targets

The Pi npm tarball is identical for linux-amd64 and linux-arm64, with no CPU/OS restriction and no `.node` addon in either extracted coding-agent package. Measured tarball sizes are **7,899,382 → 8,053,364 bytes** (+153,982); registry unpacked sizes are **24,401,012 → 25,142,540 bytes** (+741,528). Bundled JS directory bytes rise **9,684,935 → 10,155,919**. These are package measurements, **not core archive sizes**. [U1, U2]

The existing Photon image implementation and QuickJS/WASI dependencies remain at 0.3.4 and 3.6.2. The optional native Claude SDK platform packages remain 0.3.321, including Linux x64/arm64 and their musl variants; none is added or upgraded by this resolution. The upstream bundler still treats optional `bufferutil`, `utf-8-validate` and `kerberos` as external, not as newly required build downloads. [U1, U5, U6; core npm lock]

Node and Chromium still come from the separate per-target locks. Core must be rebuilt natively once on each target, because npm filters platform packages and the builder refuses cross-architecture execution. Only amd64 candidate execution was tested here. **Arm64 execution and both complete archive sizes remain unmeasured**; do not substitute the npm tarball sizes for manifest size/digest fields. [`scripts/build-core-runtime.sh`; `docs/operations.md`, “Build and verify runtime archives”]

## 2. Mechanical bump scope and checks

Change together:

1. `runtime/core/package.json` and its npm lock; `internal/daemon/pi-device-test/package.json` and its independent lock.
2. Accepted version in `internal/host/release_closure_linux.go` and its fixture in `release_closure_linux_test.go`.
3. Exact daemon runtime version in `internal/daemon/pi_runtime_linux.go` and `pi_runtime_linux_test.go`.
4. Exact-version checks in `pi_credentials_helper.mjs`, `pi_device_helper.mjs`, `pi_models_helper.mjs`, `context_detail_helper.mjs`, `recap_settings_helper.mjs`, and `session_name_helper.mjs` under `internal/daemon/`. These are real refusals, not documentation constants.
5. Review version-specific comments in the launcher, companion and `internal/AGENTS.md` against the new runtime; do not mechanically change unrelated occurrences of `1.5.2`.

**Do not regenerate unrelated inputs:** `runtime/core/artifact-lock.json` contains Node and Rust tools, not Pi npm tarball SHA-256s. Its Node/tool pins and crate/SPDX records do not change for this bump. Likewise, neither `runtime/core/browser-lock.json`, the optional browser profile, nor `web/package-lock.json` needs a change: this Pi upgrade does not change Playwright/Chromium. If any of those independent pins is deliberately changed later, its own records and qualification become separate work.

**Do regenerate outputs:** new core archives for both architectures, their `artifact.json` component/file inventories, sizes and SHA-256s, retained npm licence records/notices, and the final release manifest/digest. Never reuse old core archive bytes with a new Pi pin. Source changes invalidate the runtime cache's content key. [`scripts/core-runtime-build.py`; `scripts/prepare-release.sh`; `TESTING.md`]

The carried patch is **`runtime/core/bridge-patch.json`**, applied by `scripts/core-runtime-build.py` to `pi-claude-bridge`, not to Pi itself. The bridge remains 0.12.0. Its old text matched exactly once against the candidate installation, and the bridge tool-dispatch tests passed. Keep the patch; upstream Pi changes do not replace the bridge's built-in-search turn-mode policy. Also retain the companion's failed-write rollback guard: candidate tests still reproduce the native torn-append behavior it repairs. [`runtime/core/AGENTS.md`; `internal/daemon/process-extension.mjs`; candidate tests below]

### Evidence executed here

All installs and candidate executions were in disposable scratch copies; no product pin, lock or implementation changed.

- Registry/tarball integrity checks and `npm audit signatures`: passed as above.
- Scratch lock resolution and `npm ci --ignore-scripts --no-audit --no-fund`: passed.
- With the lock's SHA-256-verified **Node 22.23.5 linux-x64**, ran `node --test` over scratch copies of these existing `internal/daemon/pi-device-test/` suites: `session-write`, `turn-modes`, `bridge-tools`, `rewind`, `turn-snapshots`, `process-extension` (`.test.mjs`). **72 passed, zero failed/skipped**, about 29 seconds. Tests used the candidate core node_modules and unchanged product test/extension sources; the bridge test applies the production patch itself. An earlier scratch run lacked copied fixture files; after supplying those files the same suites passed. No runtime regression was inferred from that setup failure.
- These cover actual candidate Pi persistence, hostile tool-hook ordering, text-only/approval dispatch, nested codemode, bridge-forwarded tools, revoke behavior, and rewind/undo logic with synthetic models. They do not prove real provider service behavior, distinct-UID deployment, or arm64.

### Required evidence when implementing

Run the repository's focused Go runner for `./internal/daemon` and `./internal/host` after updating the guards and fixture locks. This brings native credentials/device/models/context/recap/history and RPC checks onto the new version rather than accidentally proving the old fixture. Run the above native extension suites too. Use `scripts/test-profile-runtime-build.py` and the release-closure tests for lock/platform consistency. Build each target core natively and run `TestReleaseClosureBuiltCore` with `OH_CORE_ARTIFACT_DIR` pointing at its output; exercise the real pinned controller with `OH_PI_ARTIFACT_DIR` and `scripts/test-real-pi-controller.sh`. The integrated clean gate and full release manifest verification remain release obligations, not results of this research. [`TESTING.md`]

## 3. Product features touched

| Feature | Product paths and relevant upstream effects |
| --- | --- |
| Conversation start/resume, streaming and cancellation | `internal/daemon/pi_runtime_linux.go`, `pi_rpc_linux.go`, `pi_events_linux.go`, `pi_writer_controller_linux.go`; RPC binding/event ordering, JSONL performance, queued prompts and cancellation fixes. `web/src/app/pi.ts` consumes the product projection, not a new Pi wire schema. |
| Provider setup and model selection | `pi_credentials_helper.mjs`, `pi_device_helper.mjs`, `pi_models_helper.mjs`, their Go callers and `model_observations_linux.go`; OAuth retry fix, catalog/default changes, thinking/caching support. |
| Context view, history, recap and names | `context_detail_helper.mjs`, `history_blocks_linux.go`, `recap-extension.mjs`, `recap_settings_helper.mjs`, `session_name_helper.mjs`, `web/src/app/contextDetail.ts`; compaction/usage and session persistence changes. |
| Tool approval, participant turns, worker lifecycle | `process-extension.mjs`, `runtime/core/bridge-patch.json`, `runtime/core/taskfleet-skills.mjs`; tool dispatch, startup events, reduced loaded-skill memory and structured bash output failures. |
| Rewind/undo | `rewind-extension.mjs`, `internal/daemon/turn-snapshots/`; unchanged extension APIs exercised against candidate persistence. |
| Native terminals and agent launcher | `runtime/core/agent-bin/pi`; new agent-dir flag, terminal resume protocol, shutdown/keyboard fixes. Browser terminal support for new escape protocols is not implied. |

Upstream change sources: [U2, U3]; path mapping from the named product files.

## 4. Capability proposals, not bump requirements

1. **Additional model-call accounting.** `pi.appendUsage()` can record subagent/model usage absent from assistant messages. Consider it for product background work only after choosing attribution and avoiding double counting. Extend the context/history projection and browser display deliberately; extra usage must not be mistaken for tokens currently occupying the main conversation. Relevant paths: `background-model.mjs`, `context_detail_helper.mjs`, `history_blocks_linux.go`. [U2]
2. **Stateless MCP compatibility.** Pi 1.8.0 negotiates MCP 2026-07-28 and supports an explicit protocol setting plus an `mcp.json` schema. The dependency upgrade supplies native compatibility; any Habitat configuration UI would additionally need schema-backed validation, protocol negotiation fixtures and unchanged own-UID/approval boundaries. Do not silently rewrite existing MCP configuration or replace the product's relay. [U2, U8; `cmd/` relay and `internal/daemon/process-extension.mjs`]
3. **Image generation and decision models.** New image endpoint support, generation sizing/aspect controls, and additional classifier catalogs are available through codemode. A first-class product feature would need artifact presentation/storage, model-type selection, usage attribution and explicit verification that every dispatch obeys the current turn mode. Native capability is not authorization to enable a bypass. [U2; `runtime/core/AGENTS.md`]
4. **Richer diagnostics/notices.** Surface structured missing-full-output reasons and selected provider/compaction notices where useful, using `pi_diagnostics_linux.go`, history projection and browser tool cards. Upstream's new per-notice settings should remain native settings rather than a second competing store. [U2]
5. **Terminal resume and unloaded local-model discovery.** OSC 7577 resume and richer llama.cpp catalogs could improve native-terminal/local-model workflows. A browser-terminal resume feature would require an explicit design preserving original tool restrictions, profile and cwd; a local-model UI should reflect upstream discovery rather than invent a parallel catalog. Neither is necessary to accept the pin. [U2]

## 5. Verdict

**Safe to bump mechanically**, including the exact-version acceptors and fixture locks, followed by the focused and per-target checks above. The observed supply chain verifies, Node is compatible, the resolved licence declarations do not change families, and the tested companion/bridge/persistence boundaries remain intact. There is no identified product adaptation requiring a design decision. The release's youth and unexecuted arm64/full-archive qualification are explicit limits, not claims that those checks passed. Do not fold the capability proposals into the dependency update.

## Sources

Upstream sources were fetched directly with bounded network calls; npm distributions are the actual published bytes, not reconstructed GitHub builds.

- **U1 — Registry metadata:** `https://registry.npmjs.org/@earendil-works%2fpi-coding-agent` (version records, timestamps, tags, integrity, repository, maintainers, engines and dependency declarations).
- **U2 — Published artifacts:** `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.5.2.tgz` and `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.8.0.tgz`; especially `CHANGELOG.md`, `package.json`, `dist/modes/rpc/{rpc-mode.js,rpc-types.d.ts}`, `dist/modes/json-event.js`, `dist/core/session-manager.js`, and extension declarations. Candidate SHA-512 integrity: `sha512-0ZsEDc+/Gl/ag6TNpPGecIWfC0DGsaVJonAT/8erGfBbSBwd8y/MQHZ+27uKT6SdWRsNjORQgcOz+dBILLep5g==`.
- **U3 — Upstream comparison:** `https://github.com/earendil-works/pi/compare/v1.5.2...v1.8.0`; API comparison is truncated, as disclosed above.
- **U4 — Candidate provenance/publish attestations:** `https://registry.npmjs.org/-/npm/v1/attestations/@earendil-works%2fpi-coding-agent@1.8.0`.
- **U5 — Resolved package evidence:** registry-resolved tarballs and installed `package.json`/licence files for the changed packages, obtained with the scratch core lock. The checked-in baseline is `runtime/core/package-lock.json`; the candidate resolution is described above, not committed as a second lock.
- **U6 — Upstream bundler:** `https://raw.githubusercontent.com/earendil-works/pi/v1.8.0/scripts/build-coding-agent-bundle.mjs`.
- **U7 — Registry signing keys:** `https://registry.npmjs.org/-/npm/v1/keys`.
- **U8 — Candidate MCP documentation:** `docs/mcp.md` inside the integrity-verified 1.8.0 npm artifact.

Repository policy and verification sources: root `AGENTS.md`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md`, and the implementation paths cited inline. Report-only validation: `python3 scripts/validate-project-view.py` and `git diff --check`.
