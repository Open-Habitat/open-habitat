Verdict: needs-work

# Playwright Core 1.66.0 runtime assessment

Assessed 2026-12-10, approximately 20:48 UTC, against product commit `2f4f83d95418d09377c3071d3e7ccfbebd79fc24`. No runtime inputs were changed.

## Decision

Do not automate a root dependency bump. The pinned page-reader package itself requires **exactly 1.58.0**. A disposable npm resolution with the unchanged page reader and root `playwright-core: 1.66.0` produced both:

```text
node_modules/playwright-core                                      1.66.0
node_modules/@open-habitat/pi-page-reader/node_modules/playwright-core 1.58.0
```

The reader imports Playwright from its own package, so that change would leave the product's actual page reads on the old driver. In addition, the shared Chromium shell and Python QA driver are coupled: the current shell is Chromium 145/revision 1208, whereas 1.66.0 expects Chromium 160/revision 1259. Recommend a coordinated page-reader release, driver/browser lock update and native qualification, not an override that silently replaces the reader's declared dependency. This is a product integration requirement, not evidence that upstream is malicious or un-installable. Sources: [U2], [U4], [U7]; `runtime/core/package-lock.json`, `scripts/browser-runtime-build.py`, `runtime/core/browser-lock.json`.

## 1. Installability and upstream changes

### Runtime requirements and breaking changes

The npm engine floor rises from Node `>=18` to `>=20`. The actual product artifact lock and builder pin **22.23.5**, which satisfies it; the version mentioned elsewhere in testing instructions is not the shipped Node authority. Upstream stopped testing Node 20 in 1.65 and recommends supported Node 22/24/26 lines. The product builds on Ubuntu 24.04; removal of Debian 11 and Ubuntu 20.04 support does not remove that platform. Sources: [U1–U4]; `runtime/core/artifact-lock.json`, `scripts/core-runtime-build.py`.

Relevant compatibility changes across 1.59–1.66, not just the final release:

- **1.59:** dropped macOS 14 WebKit and experimental Svelte component testing; JUnit error classifications changed. Not a Linux core reader migration.
- **1.60:** removed `Locator.ariaRef`, expose-binding `handle`, connection `logger`, and old context video options. The pinned reader does not use these.
- **1.62–1.63:** headless clipboard becomes isolated from the OS; old Debian/Ubuntu support ends; Linux arm64 Chromium switches to Chrome for Testing.
- **1.64:** device presets forward `screen`; hidden-frame visibility becomes stricter. JSX transformation and missing-snapshot test outcomes also change in the test runner.
- **1.65:** actions wait for non-inert elements; cookie matching, request query composition and JSON-string encoding change; proxy credentials answer proxy challenges only, not website authentication. Accessible-name extraction excludes more unrendered text. Test-runner class-field initialization, stylesheet imports, empty-shard handling, blob cleanup and source locations also change.
- **1.66:** async locator predicates are awaited; aria snapshots and option/optgroup names change; AI snapshot links may be relative; URL-derived cookie paths follow RFC default-path semantics.

The reader primarily uses context creation, navigation, evaluation and screenshots, rather than locator interactions or the test runner. It supplies a per-read proxy without credentials and closes contexts on cancellation. Nevertheless, network/proxy and browser behavior need real regression checks; absence of a removed API call is not a browser-compatibility proof. Sources: version-tagged notes [U1], reader artifact [U7].

### Package and source diff

Compared both published tarballs' manifests, browser manifests, licence files and file trees, and inspected the upstream compare [U5]. The compare reports 2,731 commits ahead and divergent histories; its paginated/truncated file list is not a complete audit. The public package entry remains, but many old `lib/*` subpath exports disappear in favor of a bundled implementation (`coreBundle`, `bootstrap`, registry and CLI-client entries). The reader uses the public `playwright-core` import, not those internals. Neither version declares npm dependencies, optional dependencies or lifecycle scripts in its published manifest. **No npm dependencies does not mean no bundled dependencies.** Sources: [U2–U5], [U7].

### Licence and bundled code

The top-level Apache-2.0 `LICENSE` is byte-identical. The old long `ThirdPartyNotices.txt` is replaced by a short pointer to bundle-sidecar notices. The new tarball contains `lib/utilsBundle.js.LICENSE`, `lib/serverRegistry.js.LICENSE` and `lib/webp_codec.LICENSE`; the last accompanies a new WebAssembly codec. Reviewed notice texts include MIT, ISC, BSD-3-Clause, Blue Oak Model License 1.0.0, and Emscripten's MIT/NCSA alternatives. Blue Oak and NCSA text were absent from the old consolidated notice. Preserve and inventory these texts rather than labeling all bundled code Apache-2.0. No copyleft requirement was identified in the inspected candidate notices; this is not a legal opinion or a complete upstream dependency audit. Source: downloaded package contents [U4].

Bundled code also changes substantially: examples include new file-watching, shell/browser-discovery and proxy-negotiation dependencies; MCP SDK, Hono, Commander, proxy agents, WebSocket and schema libraries change versions. This warrants reviewing the sidecar inventory even though npm's ordinary dependency graph remains empty. The tarball has no `.node` addon or ELF executable; its new `lib/webp_codec.wasm` is portable Wasm, not a Linux architecture-specific native module. Sources: old/new package trees and notices [U4].

### Supply chain and age

At observation, npm `latest` was 1.66.0, published **2026-12-10T19:57:13.051Z**, about 51 minutes old; GitHub also marked v1.66.0 latest. Neither version metadata had a deprecation marker. The candidate was neither superseded nor observed yanked, but had almost no post-release soak time. Sources: [U2], [U6].

Both packages retain the same official repository. The maintainer list changes from four entries to five: three persist, the old bot entry disappears and two Microsoft release-service entries appear. Both show GitHub Actions trusted publication, with a changed OIDC configuration identifier. Do not equate that change with verified continuity of every publishing permission. Source: [U2].

Downloaded tarballs matched their registry SHA-512 integrity values. Using the live npm key endpoint, Node's crypto verifier accepted the old signature and **both** candidate signature entries over `name@version:integrity`; both candidate entries use the same registry key, not two independent signers. Both versions expose publish and SLSA-v1 attestations. Decoded provenance preserves repository/owner numeric identity, but changes from the tag-triggered `publish_release.yml` to manually dispatched `publish_manual.yml` on `release-1.66`. Candidate commit `3c14ce782706e0a5c474a7034e5eafbd4fe0b7a4` matches registry `gitHead`; its provenance subject digest matches the downloaded bytes. **The Sigstore certificate/transparency chain was not cryptographically verified here.** Complete provenance verification before accepting the build input; decoded JSON alone is not that proof. Sources: [U2], [U6], [U8], [U9].

### Both archive targets and sizes

| Input | 1.58.0 | 1.66.0 | Consequence |
|---|---:|---:|---|
| npm tarball, bytes measured | 2,208,268 | 3,274,058 | Same tarball on both targets; +1,065,790 bytes |
| npm unpacked bytes, registry | 9,311,756 | 14,145,929 | +4,834,173 bytes before runtime archive compression |
| npm file count, registry | 363 | 125 | Bundling reduces files, not byte size |
| expected headless shell | 145.0.7632.6 / 1208 | 160.0.8195.19 / 1259 | Coordinate driver and browser |

Candidate CLI `install --dry-run chromium-headless-shell` was inspected for Ubuntu 24.04 x64 and with the arm64 platform override. Both resolve official Chrome for Testing downloads. HTTP HEAD followed redirects successfully; advertised ZIP lengths were **137,509,322 bytes for linux64** and **134,384,021 for linux-arm64**. These are HTTP metadata, not measured downloads or final archive sizes. Browser ZIP contents, expanded sizes, SHA-256s, notice placement and actual native launches were not verified in this research. Sources: [U2–U4], [U10].

Unlike the present arm64 lock's older Playwright-built shell and separate notice input, the candidate uses the Chrome for Testing arm64 layout. Inspect its actual prefix and embedded notices before replacing that lock. The current builder rejects an extra fallback notice when the archive already includes its own required notice. The CLI dry run also lists FFmpeg 1013; **do not automatically add it** to core: the product explicitly downloads only locked shell inputs, and page reading does not record video. Native Node and existing unrelated native dependencies still require builds on each target architecture. Sources: [U1], [U4], `scripts/browser-runtime-build.py`, `scripts/build-core-runtime.sh`, `runtime/core/browser-lock.json`.

## 2. Required integration work and proof

1. **Fix the effective dependency, upstream first.** Qualify and release the page-reader package against the new driver, preserving its sandbox and egress contract. Update its release URL and the root driver pin together; regenerate `runtime/core/package-lock.json` with scripts disabled. Inspect all nested Playwright entries, not only the root version. The disposable lock-resolution result above proves why this is necessary. Sources: [U7], `runtime/core/package.json`, `runtime/core/package-lock.json`.
2. **Update the shared browser closure.** Regenerate `runtime/core/browser-lock.json` with official target-specific shell URLs, measured SHA-256s, revision/version, archive prefixes and correct notice inputs. Update both Python Playwright wheel records in `runtime/profiles/browser/artifact-lock.json` and their SHA-256s to a release carrying exactly the same shell revision/version. Re-resolve and review wheel dependency requirements; do not assume the old greenlet/pyee/typing-extensions set remains sufficient. Python release availability was not checked here. If no matching wheels exist, settle that coupling before shipping. Source: `scripts/browser-runtime-build.py:add_browser`, both current browser locks.
3. **Update release acceptance deliberately.** Change the Playwright and page-reader accepted versions in `internal/host/release_closure_linux.go` and its fixtures; change `HeadlessShell` version/directory and shell fixtures. The existing negative unpinned-version case should remain negative. Check sandbox executable path policy on both layouts. Sources: `internal/host/release_closure_linux_test.go`, `internal/host/apply_generation_linux.go`, `runtime/core/page-reader-loader.mjs`.
4. **Preserve full notices and regenerate outputs.** `core-runtime-build.py` copies sidecar licence files but only registers package-root names starting with license/licence/copying/notice as `license_files`. Extend/test attribution for the new nested bundle/codec notices so the declared licence inventory is complete, not merely present somewhere in the payload. Rebuild component/file hashes, notices, `artifact.json`, core archives, manifest and their SHA-256/size records. Browser-profile wheel notices are collected separately. Sources: `scripts/core-runtime-build.py`, `scripts/browser-runtime-build.py`.
5. **Leave unrelated records alone.** `runtime/core/artifact-lock.json` holds Node and Rust tools, not this npm package; no Node tarball or Cargo/crate licence regeneration is implied. Browser SHA-256s belong in the browser lock and browser profile lock. There is no carried Playwright source patch in the core builder. Preserve the unrelated exact-match Claude bridge patch. Sources: `runtime/core/artifact-lock.json`, `runtime/core/bridge-patch.json`, `scripts/core-runtime-build.py`.

Focused acceptance for the eventual implementation:

- Upstream page-reader unit/device tests and plain-Pi discovery, then the **built** core loader with the new effective dependency. Exercise JS rendering, redirects, frames/subresources, private-address refusals and explicit-local allowance, proxy ownership, cancellation/limits, screenshots, no persistent cookies, and fail-closed sandbox behavior. Use synthetic pages/accounts. Sources: [U7], `runtime/core/AGENTS.md`.
- `python3 scripts/test-browser-runtime-build.py` and `python3 scripts/test-profile-runtime-build.py`: target selection, wheel/browser matching, notice handling and lock invariants. Add candidate layout/sidecar cases where existing fixtures do not cover them.
- Focused host tests for release closure, executable architecture, npm CPU constraints and platform selection via `scripts/test-focused.sh --area go --go-package ./internal/host` (or the documented narrower test selections). Unit fixtures do not establish native browser compatibility.
- On **each native target**, `scripts/build-core-runtime.sh --target linux-amd64|linux-arm64 NEW_ABSOLUTE_DIRECTORY`, the matching browser-profile build, and `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore`; use the runtime manifest verifier as described in `docs/operations.md`. Verify sandboxed reader operation against those outputs. No emulated/dry-run arm64 claim substitutes for this.

The tests/builds above are the implementation acceptance plan, **not reported as passed here**. Sources: `TESTING.md`, `docs/operations.md` (Build and verify runtime archives), named scripts.

## 3. Product features touched

- **Agent `read_page`:** `runtime/core/agent-bin/pi` loads `runtime/page-reader/extension.mjs`; `runtime/core/page-reader-loader.mjs` registers the external package with the shipped browser directory. In that package, `registerPageReader`, `headlessShell`, `readPage` and its per-read proxy perform browser launch, rendering, extraction, screenshot and network confinement. Sources: [U7], those product files.
- **Optional Python browser QA environment:** `runtime/profiles/browser/artifact-lock.json` and `scripts/browser-runtime-build.py` pair its wheelhouse with core's shell. Its driver is a separate distribution, not updated by npm. Sources: those files.
- **Install/upgrade acceptance and sandbox delivery:** `internal/host/release_closure_linux.go`, `internal/host/apply_generation_linux.go` and core/browser builders validate and publish these bytes and executable policy. Sources: those files.
- **Not an automatic server-browser migration:** `internal/browserhost` and the CLI's browser actions have their own production browser/control implementation. Likewise `web/package.json` owns the development Playwright Test dependency separately. A core npm pin change does not upgrade either by itself. Sources: `internal/browserhost`, `internal/cli`, `web/package.json`.

## 4. Capability proposals, not bump scope

| Opportunity | Upstream basis | Additional product work |
|---|---|---|
| More direct cancellation and smaller screenshots | AbortSignal support and WebP screenshots in 1.62 | Adapt and test reader cancellation, tool schema/image MIME handling and byte budgets; retain cleanup on every exit. |
| Video receipts for browser work | Screencast from 1.59; Chromium-native MP4/AV1 in 1.66 | New explicit capture surface, retention/size limits, privacy and approval rules; separate browser capability qualification. Not needed for page reading. |
| Page-declared tools | Experimental WebMCP access in 1.64 | Architecture/security decision before exposing untrusted page tools: schema validation, tool dispatch, permissions and SSRF boundary must remain under product control. |
| Stronger synthetic authentication QA | Virtual passkey credentials and web-storage APIs in 1.61 | Dedicated synthetic fixtures, not importing people's logged-in browser profiles. |

Sources: [U1]. Browser-profile connections, conditional retries, project-specific servers and Bun support also appear upstream, but profile access changes authority and runner features require a separate `@playwright/test` upgrade. None is automatically supplied to product users by replacing `playwright-core`. Sources: [U1], `web/package.json`, `runtime/core/AGENTS.md`.

## 5. Evidence limits and checks performed

Performed: registry metadata/attestation retrieval; both tarball integrity checks; registry signature verification; manifest/browser/file/licence comparisons; candidate CLI dry runs for both target identifiers; browser download HEAD checks; disposable script-disabled npm lock resolution demonstrating the retained nested 1.58.0; repository integration inspection. No browser binaries were downloaded, no native runtime was installed or built, no sandbox/device suite ran, and no Sigstore-chain verification was claimed. No issue was filed and no pin or lock was modified.

Report validation passed: `python3 scripts/validate-project-view.py` (17 pages) and `git diff --check`. The recommendation is **needs-work**, specifically coordinated reader/browser integration and complete licence-record handling, rather than a supply-chain hold.

## Sources

Upstream references were retrieved on 2026-12-10. Package conclusions use downloaded tarballs, not npm's rendered description.

- **U1 — Version-tagged cumulative release notes:** https://raw.githubusercontent.com/microsoft/playwright/v1.66.0/docs/src/release-notes-js.md (sections 1.59–1.66).
- **U2 — npm registry metadata:** https://registry.npmjs.org/playwright-core ; version records https://registry.npmjs.org/playwright-core/1.58.0 and https://registry.npmjs.org/playwright-core/1.66.0 .
- **U3 — Old published package:** https://registry.npmjs.org/playwright-core/-/playwright-core-1.58.0.tgz (`package.json`, `browsers.json`, notices and file tree).
- **U4 — Candidate published package:** https://registry.npmjs.org/playwright-core/-/playwright-core-1.66.0.tgz (same inputs plus sidecar notices and codec).
- **U5 — Upstream comparison:** https://github.com/microsoft/playwright/compare/v1.58.0...v1.66.0 ; machine-readable summary https://api.github.com/repos/microsoft/playwright/compare/v1.58.0...v1.66.0 .
- **U6 — Official candidate release:** https://github.com/microsoft/playwright/releases/tag/v1.66.0 .
- **U7 — Pinned page-reader release:** https://github.com/Open-Habitat/pi-page-reader/releases/download/v0.1.0/open-habitat-pi-page-reader-0.1.0.tgz (`package.json`, `extension.mjs`, README).
- **U8 — Registry public keys:** https://registry.npmjs.org/-/npm/v1/keys .
- **U9 — Attestations:** https://registry.npmjs.org/-/npm/v1/attestations/playwright-core@1.58.0 and https://registry.npmjs.org/-/npm/v1/attestations/playwright-core@1.66.0 .
- **U10 — Candidate browser objects:** https://cdn.playwright.dev/builds/cft/160.0.8195.19/linux64/chrome-headless-shell-linux64.zip and https://cdn.playwright.dev/builds/cft/160.0.8195.19/linux-arm64/chrome-headless-shell-linux-arm64.zip .
