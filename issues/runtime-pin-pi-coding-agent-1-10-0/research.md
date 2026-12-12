Verdict: hold

# Pi 1.10.0 runtime assessment

**Do not raise this pin automatically.** The candidate installs, but breaks the currently shipped Claude bridge: both existing bridge tool-dispatch tests pass with Pi 1.9.0 and fail with 1.10.0, including on the runtime's pinned Node 22.23.5. The bridge refuses the turn before calling its synthetic Claude executable because the captured and dispatched system prompts order the new `model` section differently. This is a demonstrated compatibility regression, not merely an untested breaking-change notice. Keep 1.9.0 until the Pi/bridge combination is corrected and qualified. [E1, U2, U3]

Assessed on **2026-12-12**, against product commit `e19531381a4da7d19bac5a790ce169523fc00c9b`. Only this report changes the product tree. All candidate installations and experiments used disposable copies and synthetic fixtures.

## 1. Installability, requirements and distribution

### Release and compatibility

Registry metadata reports publication at **2026-12-11 22:25:19.042 UTC**; the release was approximately three hours old during inspection. `latest` was 1.10.0, with no deprecation marker. The registry still served both versions and their integrity-checked tarballs. No superseding release was observed. This is a very young release, not evidence of production soak. [U1]

Both versions require **Node >=22.19.0**. The product actually pins **22.23.5** for both targets in `runtime/core/artifact-lock.json`, rather than the older Node version mentioned in the general test instructions. Unchanged `undici` 8.12.4 has the same minimum and remains aligned with the product's direct dependency. No Node or Ubuntu requirement change is needed for this candidate. `npm ci --ignore-scripts --no-audit --no-fund` succeeded on the candidate resolution. [U1, U4, R1, E1]

The upstream changes include the intervening **1.9.1**, not only the 1.10.0 notes:

- **Declared breaking change:** codemode's `reachesTools` now returns an empty list. Extensions that used it to register tools just before a script starts must instead declare `registerPendingNamespace(namespace, ready)`. Codemode waits for the namespace at the individual call or lookup, with a one-minute bound. Open Habitat's tracked runtime/daemon sources have no `reachesTools` consumer; its permission hooks operate on actual dispatched calls. The candidate passed the existing 20 turn-mode tests, including nested codemode and per-call approval. This does not qualify every user-installed extension. [U2, U3, R3, E1]
- MCP connection waiting moves into pending namespaces; stdio shutdown no longer waits indefinitely for inherited output pipes. MCP permission, startup, reconnect and cancellation paths deserve focused qualification. [U2, U3]
- The system prompt gains a model identity section; 1.10.0 also updates it after model switches. **This breaks the current bridge combination in the experiment below.** Symlinked instruction/extension discovery is deduplicated; native export accounting, cache notices, local-model thinking behavior and terminal rendering also change. No session-format migration was identified in the inspected changes. [U2, U3]

### Observed blocker: Claude bridge prompt identity

The production-patched `pi-claude-bridge` 0.12.0 records the prompt from Pi's extension context at turn boundaries and matches the provider's eventual prompt to that record. Under 1.10.0 the recorded prompt ends with **`model`, then `cwd`**, while the provider receives **`cwd`, then `model`**. The sections have the same content and total length, but the strings differ. The bridge's fail-closed prompt capture rejects them; no forwarded tool execution reaches the fixture. The error starts `prompt-capture: no capture`. [U3, U5, E1]

Reproduction uses the unchanged `internal/daemon/pi-device-test/bridge-tools.test.mjs`, its synthetic Claude executable, the production companion, and `runtime/core/bridge-patch.json`. It requires no real credentials or external model request. The two failures are the participant tool-blocking case and the owner tool-execution case. A separate diagnostic-only copy printed the differing suffixes; neither product code nor the assertions were relaxed. The failure reproduces with both Node 22.23.2 and the SHA-256-verified **pinned 22.23.5**. The same bridge tests pass with the baseline lock on both Node versions. [E1]

This establishes the incompatibility and the prompt-order mismatch, not which upstream component should own its repair. Do not remove the bridge's refusal or discard prompt sections to make the test pass. A correction must retain instructions, skills and context, agree on the effective prompt after model switches and tool-loadout changes, and preserve the existing tool-approval guarantees. [U5, R3]

### Supply chain and licences

The version manifests have the same repository (`earendil-works/pi`, `packages/coding-agent`), maintainer set and publisher identity. The package remains **MIT**. Both tarball downloads matched their registry SHA-512 integrity values. The candidate's integrity is:

```text
sha512-9300XHCA+1ZeRH8QeDhA2JVKhDhRAtyUZ5/goIzDMy0dfmNH+K4/wtLZczrSy10KyULW3c2a6E8XLmHqr6rArg==
```

Both versions advertise registry signatures and SLSA v1 provenance. On the pristine candidate installation, **npm 10.9.8 `audit signatures` passed: 222 packages had verified registry signatures and 53 had verified attestations**. These counts describe the installed target, not every optional foreign-architecture package or a vulnerability audit. The decoded candidate provenance binds the package digest to repository tag `v1.10.0`, source commit `23b38e60d3506a7fefc2b31db65e680f4d7a8350`, and `.github/workflows/build-binaries.yml` on a GitHub-hosted runner. This is positive identity/build evidence, not proof of harmless behavior. [U1, U6, E1]

A scratch regeneration of the **existing product lock**, changing only the Pi dependency, retained all **231 package records** (including the root). Exactly eight package versions changed from 1.9.0 to 1.10.0: `pi-coding-agent`, `pi-ai`, `pi-agent-core`, `pi-codemode`, `pi-mcp`, `pi-schema`, `pi-telemetry`, and `pi-tui`. All remain MIT, require the same Node minimum, and have no install-script marker. No third-party dependency was added, removed or upgraded. The agent's direct dependency names and third-party versions are unchanged; its scripts have no install lifecycle hook. The unchanged graph still contains `protobufjs`'s install hook, which the builder suppresses with `--ignore-scripts`. Existing peer-range warnings from `@aliou/pi-utils-settings` remain and should not be hidden with a forced resolution. [U1, U4, R1, E1]

The upstream monorepo lock also changes desktop/web-app dependencies; those are not additions to the product's resolved npm closure. No licence-expression change was found for the eight changed packages or their product dependency graph. Existing image/WASM dependencies retain their terms, including Apache-2.0 for `@silvia-odwyer/photon-node`; the Claude SDK/bridge closure is **not** blanket MIT. The agent tarballs do not supply a top-level licence file; the current builder retains their SPDX-bearing package metadata as the licence record. This inspection is not an independent attribution audit of every minified bundled source: retain all supplied notices and metadata, rather than treating an unchanged package licence as a new redistribution grant. [U4, R1, R2]

### Both archive targets

The Pi tarball is common to **linux-amd64 and linux-arm64**; the changed packages add no CPU/OS-specific dependency or native build step. Existing QuickJS and Photon WASM dependencies remain unchanged. The Claude SDK still selects its existing architecture-specific optional binaries; Chromium and Node still come from their existing per-target locks. There is no newly introduced per-target download in this resolution. Both native archive builds remain necessary: a successful x64 npm installation does not qualify arm64. [U1, U4, R1, R2]

Measured Pi tarball sizes:

| Measure | 1.9.0 | 1.10.0 | Change |
| --- | ---: | ---: | ---: |
| Compressed download, bytes | 8,073,088 | 8,130,550 | +57,462 |
| Registry unpacked size, bytes | 25,211,219 | 25,424,320 | +213,101 |
| Registry file count | 1,351 | 1,355 | +4 |

Across the eight installed `@earendil-works` packages, regular-file bytes increased from **35,114,243 to 35,391,742** (+277,499) on amd64. These are package measurements, **not core archive sizes**. Neither complete core archive was built; compressed archive size, expanded size and target-specific inventories must be measured by the real builders after the blocker is fixed. [U1, E1]

## 2. What a later bump must change and prove

The following is preparation for a corrected combination, **not approval to bump 1.10.0 now**. [R1–R4]

1. Raise `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with `--package-lock-only --ignore-scripts`, preserving unrelated locked dependencies. Raise the fixture pin and regenerate `internal/daemon/pi-device-test/package-lock.json` as well. Keep direct `undici` at 8.12.4 unless a later candidate actually changes its requirement.
2. Update the exact accepted version in `internal/host/release_closure_linux.go` and its test fixture, `internal/daemon/pi_runtime_linux.go` and its test, and the version guards in `pi_device_helper.mjs`, `pi_credentials_helper.mjs`, `pi_models_helper.mjs`, `pi_google_login_helper.mjs`, `context_detail_helper.mjs`, `recap_settings_helper.mjs`, and `session_name_helper.mjs`. Updating only npm locks would leave the installed runtime rejected by its own helpers.
3. There is **no carried Pi source patch** in the core builder. Preserve the existing exactly-once **bridge** patch in `runtime/core/bridge-patch.json`. A bridge upgrade or new compatibility patch is separate work requiring its own prompt/permission proof; the current web-tools patch applies successfully but does not fix this regression.
4. **Do not regenerate unrelated artifact inputs:** `runtime/core/artifact-lock.json` contains Node and Rust tools, not Pi tarball digests. Its Node/tool SHA-256s, Rust Cargo/crate licence records, `CoreAgentTools`, `runtime/core/browser-lock.json`, browser-profile lock, Go-tool notices and iron-proxy records have no reason to change for this Pi-only resolution. Likewise, the frontend `web/package-lock.json` is not a Pi runtime lock. If the repair also changes one of those components, reassess that component explicitly.
5. Rebuild **both native core archives**. `scripts/core-runtime-build.py` must generate fresh per-file/component digests, retained npm licence records, `artifact.json`, archive SHA-256/size/expanded-size records and the release manifest. Old core bytes cannot be reused after a pin change. A release manifest still describes and verifies its complete core/integrations closure; rebuilding unrelated tools is not implied by a Pi-only change.

Focused evidence required before lifting the hold:

- First, make **both bridge tests pass** against the proposed combination, and retain the passing `turn-modes.test.mjs` nested-call/approval cases. Add or use prompt-identity cases for first turn, resumed sessions, model switches and late tool changes; an owner-only happy path is insufficient.
- Run `node --test internal/daemon/pi-device-test/*.test.mjs` with the regenerated fixture lock and `umask 077`. Cover model selection/thinking, credentials/device login, recap, background models, context/session handling, bridge transcript and permission behavior.
- Run `scripts/test-focused.sh --area go --go-package ./internal/daemon` and the affected `./internal/host` tests, including `TestReleaseClosure`, `TestReleaseNPMLockCPU`, `TestReleaseExecutableArchitecture` and runtime version validation. The focused runner supplies the pinned SDK fixture and schema prerequisites.
- Run `python3 scripts/test-profile-runtime-build.py`; build core with `scripts/build-core-runtime.sh --target linux-amd64 NEW_OUTPUT` and separately on a native arm64 builder with `--target linux-arm64`. Verify each with `OH_CORE_ARTIFACT_DIR=... go test ./internal/host -run TestReleaseClosureBuiltCore` and the release manifest verifier.
- Exercise `OH_CORE_RUNTIME=... go test ./internal/daemon -run TestMCPBuiltRuntimeAgent` for the pending-namespace path and the built integrations OAuth fixture where relevant. Run `scripts/test-real-pi-controller.sh` with the candidate archives for mapped-UID controller acceptance. These are not replaced by the single-UID tests performed here.

## 3. Product features touched

| Product surface | Code paths and consequence |
| --- | --- |
| Claude-subscription conversations | `internal/daemon/pi_models_helper.mjs`, `pi_credentials_helper.mjs`, `process-extension.mjs`, `runtime/core/bridge-patch.json`; current bridge prompt matching fails before work starts. |
| Participant turns, approval, nested tools | `internal/daemon/process-extension.mjs`, `microsoft-permission.mjs`, `pi-device-test/turn-modes.test.mjs`; codemode/MCP scheduling changes, but actual nested calls still use Pi dispatch. Existing turn-mode tests pass; delayed registration needs dedicated coverage. |
| Connected integration tools and sign-in | `internal/daemon/integrations/pi_mcp_linux.go`, `remote_mcp_linux.go`, `internal/daemon/mcp_runtime_linux_test.go`, native MCP relay; startup waiting, reconnection and stdio cleanup change upstream. |
| Models and thinking controls | `internal/daemon/pi_models_helper.mjs`, `pi_models_linux.go`, `web/src/app/PiModelSelector.tsx`, `PiModelList.tsx`; catalog additions and supported thinking levels flow through native Pi metadata. |
| Instructions, context and extension discovery | `internal/daemon/context_detail_helper.mjs`, `runtime/core/taskfleet-skills.mjs`, `recap-extension.mjs`, `session_name_helper.mjs`; model prompt identity and symlink deduplication can change what a turn sees. |
| Native terminal Pi and worker launcher | `runtime/core/agent-bin/pi`; upstream terminal rendering and export improvements apply to native Pi, not automatically to Habitat's browser transcript renderer. |

Sources: inspected product paths [R3], upstream changelog and published implementation diff [U2, U3].

## 4. New capabilities — proposals, not bump scope

- **GPT-6.3 Astra:** upstream adds `gpt-6.3-astra` to `openai` and `openai-codex`, without `off` thinking. Habitat already reads these providers and filters levels through `getSupportedThinkingLevels`, so this should need qualification rather than a hard-coded UI model addition: catalog availability, selection/persistence and rejection of unsupported thinking. Do not silently change a person's selected/default model. [U2, R3]
- **Pending tool namespaces:** native MCP users get the less-blocking startup behavior upstream. If Habitat adds its own asynchronously registered tool namespace, declare readiness with the new API and test waiting, cancellation, failure, late arrival and approval after arrival. A browser indication of a connecting namespace would be separate contract/UI work; no such feature is needed merely to keep existing native MCP tools working. [U2, U3, R3]
- **Local llama.cpp thinking effort:** upstream discovers the template's actual effort levels and sends the matching template arguments. Habitat's model helper currently lists selected hosted providers, not llama.cpp. Browser support would require provider discovery/configuration, availability policy and model-control tests; it should not be smuggled into this pin bump. [U2, R3]
- **Radius membership:** 1.9.1 introduces the membership offering and changes Radius's default model; 1.10.0 disables its one-time startup introduction. Habitat currently has no Radius branch in its browser model catalog. Exposing it would require a product decision, native credential/sign-in integration, catalog selection and error handling. It is not a reason to redirect existing subscriptions. [U2, R3]

## 5. Evidence and limits

**E1 — experiments performed:** scratch copies of the product manifests/locks and daemon fixtures at the product commit above; npm 10.9.8. Candidate lock regeneration, candidate and baseline `npm ci --ignore-scripts`, tarball SHA-512 checks, registry signature/attestation verification, published JS/package/lock comparison, and focused tests were actually run. On pinned Node 22.23.5, the command below produced **20 pass / 2 fail / 0 skipped** with candidate dependencies; the failing pair is exactly `bridge-tools.test.mjs`. Running that file alone with baseline dependencies produced **2 pass / 0 fail**. Earlier runs on Node 22.23.2 agreed. The dependency installations and symlink selecting them were outside the product tree.

```sh
node --test internal/daemon/pi-device-test/turn-modes.test.mjs \
  internal/daemon/pi-device-test/bridge-tools.test.mjs
```

No production service, personal configuration, live provider, full browser suite, arm64 execution, complete archive build or mapped-UID fixture was exercised. The hold does not depend on assuming those unrun checks would fail. Registry attestation success is not a vulnerability assessment. No separate issue or implementation change was made; this existing pin issue carries the blocker. Report validation: `python3 scripts/validate-project-view.py` passed (17 pages), and `git diff --check` passed.

### Sources

- **U1 — npm registry version history, metadata and tarballs**, fetched 2026-12-12: `https://registry.npmjs.org/@earendil-works%2fpi-coding-agent`. Tarballs: `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.9.0.tgz` and `https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.10.0.tgz`.
- **U2 — upstream changelog**, 1.10.0 and 1.9.1 sections: `https://github.com/earendil-works/pi/blob/v1.10.0/packages/coding-agent/CHANGELOG.md`. Read from the integrity-verified published package.
- **U3 — upstream comparison:** `https://github.com/earendil-works/pi/compare/v1.9.0...v1.10.0`. The GitHub API file list stops at 300 files, so it was not treated as the full diff. Published unbundled JS was compared directly, particularly `dist/core/{agent-session,system-prompt,resource-loader}.js`, `dist/core/extensions/loader.js` and `dist/extensions/{codemode,mcp}`. Source counterparts are under `packages/coding-agent/src/` at tag `v1.10.0`.
- **U4 — upstream dependency records:** versioned package manifests in the npm packages; `https://raw.githubusercontent.com/earendil-works/pi/v1.9.0/package-lock.json` and `https://raw.githubusercontent.com/earendil-works/pi/v1.10.0/package-lock.json`; compared with the scratch candidate product lock.
- **U5 — shipped bridge source:** `https://github.com/elidickinson/pi-claude-bridge`, version 0.12.0 as resolved by the product lock; inspected `src/index.ts` (`recordSystemPrompt`, turn-boundary handlers, provider lookup) and `src/prompt-capture.ts` (`resolveOrDerive`) from the installed locked package.
- **U6 — registry provenance and keys:** `https://registry.npmjs.org/-/npm/v1/attestations/@earendil-works%2fpi-coding-agent@1.10.0` and `https://registry.npmjs.org/-/npm/v1/keys`; installation verified using `npm audit signatures` before diagnostic instrumentation.
- **R1 — product build inputs:** `runtime/core/{package.json,package-lock.json,artifact-lock.json,browser-lock.json,bridge-patch.json}`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`.
- **R2 — release requirements:** `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”; `internal/host/release_closure_linux.go` and its tests.
- **R3 — product integration:** paths named in sections 2–4 and the existing synthetic `internal/daemon/pi-device-test/{bridge-tools,turn-modes}.test.mjs` fixtures.
- **R4 — generated records:** `scripts/core-runtime-build.py`, `scripts/browser-runtime-build.py`, `scripts/rust-tools-runtime.py`, `scripts/rust-tool-lock.py` and `scripts/prepare-release.sh`.
