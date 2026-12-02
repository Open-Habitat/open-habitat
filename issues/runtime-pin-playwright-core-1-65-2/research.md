Verdict: needs-work

# Playwright Core 1.65.2 runtime assessment

Assessed on 2026-12-02 against repository revision `3f0ab2ada`. **Do not automatically raise just the root npm pin.** The page-reader package independently requires exactly 1.58.0; a root-only bump installs two versions and leaves the actual reader on the old one. A useful upgrade needs a coordinated page-reader release, browser lock and optional Python browser-profile update, plus qualification of the new arm64 browser layout. This is not a finding of an upstream regression or malicious release. Sources: repository `runtime/core/package-lock.json`; the published reader [S6]; the resolution experiment below; browser package metadata [S2].

## 1. Installability and upstream changes

### Runtime and breaking changes

Both tarballs are available and their downloaded bytes match npm's SHA-512 integrity values. The package's Node engine changes from `>=18` to `>=20`; the actual product pin is **22.23.5**, not the older version mentioned in parts of `TESTING.md`. Node 22 remains in upstream's tested majors; 1.65 no longer tests Node 20. Ubuntu 24.04 remains supported on both targets. Neither npm package declares dependencies, optional dependencies or lifecycle scripts, and neither contains a `.node` addon. This is not proof of no bundled dependencies: the new package includes JavaScript bundles and a WebAssembly WebP codec. Sources: [S1–S3], `runtime/core/artifact-lock.json`, package-tree inspection.

Relevant changes across 1.59–1.65, from upstream release notes [S3]:

- 1.60 removes `Locator.ariaRef`, `exposeBinding`'s `handle`, connection `logger`, and old context video options. The published reader does not use these APIs.
- 1.62 isolates the headless clipboard from the OS and drops Debian 11. 1.63 drops Ubuntu 20.04 and switches Linux arm64 Chromium to Chrome for Testing. The product targets Ubuntu 24.04, but must adapt its arm64 archive inputs.
- 1.64 changes device-descriptor screen emulation and treats elements in hidden iframes as hidden. 1.65 adds inert-element actionability, corrects cookie domain/path matching, restricts proxy credentials to proxy challenges, changes accessible-name extraction for non-rendered text, and appends string/URLSearchParams request parameters rather than replacing existing query parameters.
- The reader uses fresh contexts, navigation, evaluation and JPEG screenshots, not interactive locators or stored login state. Its proxy uses no password, so the proxy-credential correction does not require adding credentials. Nevertheless navigation, redirect, resource-routing and cancellation behavior need regression checks against the new browser; API inspection alone cannot establish that boundary.
- Other breaking changes concern test infrastructure: Svelte experimental component testing and macOS 14 WebKit removal in 1.59; JSX/snapshot-update behavior in 1.64; TypeScript class fields, empty sharded runs, stylesheet imports, blob-report cleanup and CommonJS test locations in 1.65. They are not changes to this runtime's page-reading contract. `web/package.json` separately pins `@playwright/test` to 1.63.0; do not silently update it in this task.

The GitHub comparison reports 2,436 commits and returns only 300 file entries, so it is **not a complete file-diff audit**. Independently comparing the complete downloaded package trees found 72 added, 319 removed, 26 modified and 18 unchanged paths. The implementation is now substantially bundled (`lib/coreBundle.js`, etc.); the reader imports the public `playwright-core` module rather than old internal files. Sources: [S2, S4, S6].

### Licence and bundled components

The top-level Apache-2.0 `LICENSE` is byte-identical. Third-party notice organization changes materially: `ThirdPartyNotices.txt` now points at `lib/utilsBundle.js.LICENSE`, `lib/serverRegistry.js.LICENSE` and the WebP codec notice. Bundles include MIT/ISC/BSD-licensed components; the codec notice covers libwebp and Emscripten. Examples of changed bundled packages are the MCP SDK (1.25.2 → 1.32.0), Hono (4.11.3 → 4.13.12), and new file-watcher/WebP-related contents. An empty npm dependency map does not inventory these. Sources: both tarballs [S2].

One unresolved notice-quality detail: the new utils bundle names `proxy-agent-negotiate@1.1.0` but says it found no licence text, only a MIT declaration. Its registry record also declares MIT and points to the upstream proxy-agents repository [S9]. No incompatible licence change was established; however, the implementer should obtain and retain the corresponding upstream notice before claiming complete redistribution evidence. This report does not certify the full transitive licence closure.

The current `scripts/core-runtime-build.py` copies these sidecars and hashes them as component files, but its `license_files` selection only recognizes top-level names beginning with license/licence/copying/notice. Consequently the new sidecars are retained but are **not explicitly listed as licence records**. Extend that inventory deliberately and test it, rather than assuming a nonempty Apache record covers the bundled components. Existing `ThirdPartyNotices.txt` is also outside that filename selector.

### Supply-chain signals and release age

- npm marks 1.65.2 as `latest`, with no deprecation marker. Publication time is **2026-12-01 18:46:17.480 UTC**: a roughly one-day-old release at assessment, with little soak time. The 1.66 tag is an alpha, not a superseding stable release. The GitHub patch release describes dependency updates addressing advisories. [S1, S5]
- Repository ownership remains `microsoft/playwright`. The historical package-version maintainer lists differ: organizational publishing identities were added and a prior bot removed. This is a publishing change to note, not evidence by itself of a takeover; no personal maintainer information is reproduced here. [S1]
- Both candidate registry signatures validate over npm's `name@version:integrity` message against the fetched registry key. The tarball also matches the attestation's SHA-512 subject. Signature verification was performed locally with Node's crypto implementation, not inferred from the presence of a metadata field. [S1, S7]
- npm serves both a publish attestation and SLSA v1 provenance. The decoded provenance identifies the Microsoft Playwright repository, GitHub-hosted Actions and `publish_manual.yml`, with a main-branch workflow source commit. That is not the release-tag commit. The release workflow explicitly checks out a separately prepared release commit for publishing, so workflow-source identity must not be confused with artifact-source identity. Full Sigstore certificate/transparency verification and a reproducible source-to-tarball build were **not** performed. [S7, S8]
- No install hooks or newly declared npm dependencies were found. The smaller file count reflects bundling, not a smaller executable surface. [S1, S2]

### Both archive targets and sizes

| Input | linux-amd64 | linux-arm64 |
| --- | --- | --- |
| npm tarball | Same architecture-independent tarball | Same tarball; no native Node addon |
| Candidate browser | Chrome Headless Shell 159.0.8154.6, revision 1255 | Same version/revision, now Chrome for Testing layout |
| Candidate ZIP path suffix | `linux64/chrome-headless-shell-linux64.zip` | `linux-arm64/chrome-headless-shell-linux-arm64.zip` |
| HTTP stored length observed | 131,851,262 bytes | 130,286,843 bytes |

The package's `browsers.json` and the release tag agree on **159.0.8154.6 / 1255**. The generic 1.65 release-notes section still lists Chromium 158.0.8127.18; use the actual patch-package metadata for locks, not that summary. Upstream download URLs now use the `builds/cft` path. Sources: [S2, S3, S10]; candidate CLI dry-run and HTTP HEAD requests.

The npm tarball grows from 2,208,268 to 3,232,971 compressed bytes; npm reports unpacked size increasing from 9,311,756 to 13,973,206 bytes. These are package measurements, **not** a prediction of the final compressed core archive. Keeping the reader's nested 1.58.0 copy would add duplicate implementation bytes too. [S1, S2]

Current `runtime/core/browser-lock.json` instead locks revision 1208 / Chromium 145.0.7632.6. On arm64 it expects `chrome-linux/headless_shell` and imports the notice from the same-version amd64 archive. Candidate executable layout is `chrome-headless-shell-linux-arm64/chrome-headless-shell`; the Python builder already recognizes that executable basename, but the arm64 input prefix and notice strategy must be requalified. Do not retain the old substitute-notice record blindly: the builder rejects both a supplied replacement notice and an embedded notice together. Candidate browser ZIPs were not downloaded/unpacked, so embedded notices, extracted size, ELF dependencies and sandbox startup remain unverified. Sources: `scripts/browser-runtime-build.py`, current lock, candidate registry implementation [S2].

## 2. Required product work and proving checks

### Dependency resolution is the first blocker

`@open-habitat/pi-page-reader@0.1.0` declares `playwright-core: "1.58.0"`, and its `extension.mjs` dynamically imports that package. A disposable npm fixture containing the published reader tarball and root `playwright-core: "1.65.2"`, resolved with `--package-lock-only --ignore-scripts`, produced:

```text
node_modules/playwright-core                                      1.65.2
node_modules/@open-habitat/pi-page-reader/node_modules/playwright-core 1.58.0
```

Thus root-pin validation could pass while page reading still uses the old driver. The reader explicitly discovers the supplied executable directory, so an old driver could also be paired with a newly locked browser rather than failing cleanly at default revision discovery. Recommendation: qualify and release the reader upstream with the new driver, then update both pins together; do not add an unreviewed npm override. Sources: [S6], `runtime/core/page-reader-loader.mjs`, resolution experiment.

### Locks, generated outputs and code

1. Update `runtime/core/package.json` and regenerate `runtime/core/package-lock.json` with scripts disabled after the reader release. Check actual resolved reader dependency, integrity, engines and licence metadata, not just the root entry.
2. Regenerate `runtime/core/browser-lock.json`: both official browser downloads, SHA-256 values, revision/version, archive prefixes and verified notice sources. Keep sandbox behavior; never substitute `--no-sandbox` as qualification.
3. Coordinate `runtime/profiles/browser/artifact-lock.json`: Python Playwright wheels for both architectures must embed the exact same headless-shell revision/version. Re-resolve the wheel dependency closure and SHA-256s as required. `add_browser` explicitly rejects mismatch. Do not assume the npm and Python patch versions are both available without checking PyPI.
4. Raise the accepted npm versions in `internal/host/release_closure_linux.go` and its fixture in `internal/host/release_closure_linux_test.go`, including the reader if changed. Adapt the negative unpinned fixture if appropriate. Node's accepted constant remains 22.23.5; this bump does not require a Node update.
5. Rebuild both core archives and any delivered browser profile. Regenerate component/file digests, explicit licence records, `artifact.json`, archive SHA-256s and `release.json` through the builders and release verifier. Do not reuse the previous core archive.
6. `runtime/core/artifact-lock.json` contains Node and Rust tools, not Playwright's npm tarball. No gratuitous Node/tool checksum or Cargo crate-record regeneration is required. The browser-profile artifact lock **does** change. Preserve unrelated Rust source/licence records unchanged.
7. No carried Playwright source patch was found. `core-runtime-build.py` applies the unrelated `bridge-patch.json` exactly once; preserve it. Adapt notice inventory for bundled licence sidecars and add focused coverage.

Sources: named repository files; `scripts/core-runtime-build.py`, `scripts/browser-runtime-build.py`, `scripts/build-core-runtime.sh`; `docs/operations.md` “Build and verify runtime archives”; `TESTING.md`.

### Checks required for a later implementation

- Run upstream reader unit/device tests and plain-Pi discovery with the newly resolved driver. Test the built product loader too: synthetic JS page, redirects, extraction/links, JPEG screenshot, timeout/cancellation, concurrency, byte limits, private-address refusals and explicit-local allowance, proxy ownership and sandbox refusal. None may use a real user's browsing state.
- Run `python3 scripts/test-browser-runtime-build.py` and `python3 scripts/test-profile-runtime-build.py`, including actual new arm64 layout/notice fixtures. Exercise complete npm licence inventory and nested-dependency ownership.
- Run the focused Go host checks (`scripts/test-focused.sh --area go --go-package ./internal/host`), particularly release closure, target architecture and npm lock agreement.
- Build core on native builders for **both** `linux-amd64` and `linux-arm64`; build the matching browser profiles if delivered. Run `OH_CORE_ARTIFACT_DIR=<output> go test ./internal/host -run TestReleaseClosureBuiltCore` with the documented prerequisites, then the release manifest verifier over all delivered archives. Static tests alone do not prove browser ELF requirements or sandbox launch.
- Qualify sandboxed page reading and the Python QA wheel against that target's locked shell. The ordinary web suite uses a different Playwright dependency and cannot substitute for this evidence. The integrated clean gate is the conductor's release check, not something this research report claims to have run.

## 3. Product features touched

- **Agent `read_page`:** `runtime/core/agent-bin/pi` loads `runtime/page-reader/extension.mjs`; `runtime/core/page-reader-loader.mjs` registers the external reader with the product browser directory and sandbox guidance. Published reader `registerPageReader`, `readPage`, `egress` and `headlessShell` are the implementation boundary (see [S6]).
- **Recap-agent tool loading:** `internal/daemon/recap_linux.go` also locates the page-reader extension beside runtime Node. This is the same reader dependency, not a second implementation.
- **Optional browser QA environment:** `scripts/browser-runtime-build.py` packages the Python Playwright wheelhouse and validates it against the core shell. `runtime/profiles/browser/artifact-lock.json` currently pins 1.58.0 wheels for both targets.
- **Release acceptance and archive size:** `internal/host/release_closure_linux.go`, the core builder and generated component/file records.

The server-browser interactive CDP implementation and frontend test runner are separate surfaces, not automatically upgraded by this core npm change. Sources: named repository paths, `web/package.json`, [S6].

## 4. New capabilities — proposals, not bump scope

| Upstream capability | Possible product use | Additional work before exposing it |
| --- | --- | --- |
| AbortSignal support (1.62) | More direct cancellation of page operations | Adapt upstream reader while retaining browser/context/proxy cleanup, bounded deadlines and cancellation tests. |
| Open-shadow-root serialization (1.64) | Better extraction from component-heavy sites | Change reader extraction and test shadow content, limits and sanitization; an API upgrade alone does not improve Readability output. |
| WebP screenshots (1.62) | Smaller tool images | Explicit output-format/schema and MIME handling, size/quality comparison, codec notice retention. Current reader promises JPEG. |
| WebMCP (1.64) | Agent access to page-defined structured tools | Separate product/security decision: untrusted pages must not silently gain executable agent capabilities or bypass approval and network boundaries. Not part of read-only page reading. |
| Screencast/video controls and aria-reference APIs (1.59 onward) | Future browser demonstrations or interactive automation | Separate tool/UI contract, artifact retention limits, consent/approval rules and target-specific encoding qualification. |

Source: [S3]. These are opportunities, not a recommendation to broaden the reader during the pin update.

## 5. Verdict and evidence limits

**needs-work**, principally because the actual consumer stays on 1.58.0 after a mechanical bump and the browser/QA locks require coordinated migration. Prefer an upstream page-reader update plus a two-target browser qualification task. Resolve bundled notice completeness and explicitly record sidecars before delivery. No parent decision was needed, no additional issue was filed, and no pin or lock was changed.

Performed: registry and release/tag reads; both npm tarball integrity checks; complete package-tree comparison; registry signature verification; attestation decoding and subject matching; source/notice review; npm nested-resolution experiment; candidate install dry-run; both browser URL HEAD probes. Not performed: full Sigstore verification, complete source reproducibility, browser ZIP extraction, native builds, reader/device tests, Python wheel qualification or product runtime tests. Documentation validation and whitespace checks are recorded in the worker completion report.

## Sources

All upstream observations were fetched on 2026-12-02. Artifact-internal paths above refer to these exact tarballs, not a moving installed package.

- **S1 — npm metadata:** <https://registry.npmjs.org/playwright-core>, version records <https://registry.npmjs.org/playwright-core/1.58.0> and <https://registry.npmjs.org/playwright-core/1.65.2>.
- **S2 — inspected package bytes:** <https://registry.npmjs.org/playwright-core/-/playwright-core-1.58.0.tgz> and <https://registry.npmjs.org/playwright-core/-/playwright-core-1.65.2.tgz>; `package.json`, `browsers.json`, `LICENSE`, `ThirdPartyNotices.txt`, `lib/*.LICENSE`, implementation bundles and types.
- **S3 — tagged release notes:** <https://raw.githubusercontent.com/microsoft/playwright/v1.65.2/docs/src/release-notes-js.md>, sections 1.59 through 1.65.
- **S4 — upstream comparison:** <https://github.com/microsoft/playwright/compare/v1.58.0...v1.65.2>; API response <https://api.github.com/repos/microsoft/playwright/compare/v1.58.0...v1.65.2> (file list truncated).
- **S5 — patch release:** <https://github.com/microsoft/playwright/releases/tag/v1.65.2>.
- **S6 — actual reader consumer:** <https://github.com/Open-Habitat/pi-page-reader/releases/download/v0.1.0/open-habitat-pi-page-reader-0.1.0.tgz>, especially `package.json`, `extension.mjs` and `README.md`.
- **S7 — authentication metadata:** <https://registry.npmjs.org/-/npm/v1/keys> and <https://registry.npmjs.org/-/npm/v1/attestations/playwright-core@1.65.2>.
- **S8 — publication workflow:** <https://raw.githubusercontent.com/microsoft/playwright/v1.65.2/.github/workflows/publish_manual.yml>.
- **S9 — bundled component declaration:** <https://registry.npmjs.org/proxy-agent-negotiate/1.1.0>.
- **S10 — browser metadata and download probes:** <https://raw.githubusercontent.com/microsoft/playwright/v1.65.2/packages/playwright-core/browsers.json>; <https://cdn.playwright.dev/builds/cft/159.0.8154.6/linux64/chrome-headless-shell-linux64.zip>; <https://cdn.playwright.dev/builds/cft/159.0.8154.6/linux-arm64/chrome-headless-shell-linux-arm64.zip>.
