Verdict: needs-work

# Undici 8.14.1 runtime assessment

Assessed on 2026-12-11 against product commit `dee0922dd44be837228a0f0cbb8758fdc8e96136`. No runtime inputs were changed.

**Recommendation:** coordinate this with a Pi release that updates its own Undici dependency and bundled transport. The candidate itself looks installable; the obstacle is the product's dependency layout, not a discovered upstream regression. Raising only the direct dependency creates a second Undici installation and leaves Pi's transport behind. Do not describe that operation as a runtime-wide security update.

## 1. Installability and upstream changes

### Compatibility

Both versions require Node `>=22.19.0`; the actual core lock and release verifier pin **22.23.5**, which satisfies that requirement. The development-tool version mentioned elsewhere in `TESTING.md` is not the shipped Node pin. Neither package declares an OS/CPU restriction or runtime, optional or bundled npm dependencies. [U1, U2; `runtime/core/artifact-lock.json`, `internal/host/release_closure_linux.go`]

The complete tag comparison contains 91 commits and 144 changed files, spanning 8.13.0, 8.13.1, 8.14.0 and 8.14.1. No major-version migration or engine increase is declared, but there are observable corrections, not just internal refactoring: [U3–U7]

- 8.13.0 improves abort/connection cleanup, idle HTTP/1 socket expiry and HTTP/2 pool saturation. It now **rejects composing cache before redirect** with `InvalidArgumentError`; use `compose(redirect(), cache())` instead. This is a compatibility change for clients using the previously unsafe order.
- 8.13.1 fixes per-request TLS servername connection reuse, unused-pool cleanup, unanswered HTTP/2 PING recovery, pipeline cancellation and SOCKS5 URI credential decoding.
- 8.14.0 fixes abort reasons, HTTP/1 socket disposal, HTTP/2 cancellation/context propagation, body-bearing request deduplication and IPv6 SOCKS5 handling. HTTP/2 dispatch can begin before SETTINGS, bounded by the initial limit. The additions are listed separately below.
- 8.14.1 fixes thirteen upstream security findings involving redirect/TLS identity, environment-proxy TLS policy, cache isolation/resource bounds, retries and streams, HTTP/2 reconnect bounds, and proxy-header credential mutation. It also stops replaying consumed streaming bodies as empty, retains the headers timeout across interim responses and rejects concurrent body consumption cleanly. Previously populated persistent caches with mismatched Host authorities should be cleared. [U6, U7]

The product's direct loader uses `fetch` plus a dedicated `ProxyAgent`, not cache/redirect/retry composition. It supplies `requestTls.ca`, no proxy `headers` object, and no persistent Undici cache. Therefore the cache-order refusal and cache-cleanup advice do not require a change to this loader. Pi separately configures `EnvHttpProxyAgent`; its package and bundled code must be considered separately, as explained below. This is a source-based reachability assessment, not a claim that every advisory affects this product. [`runtime/core/web-search-loader.mjs`; U8]

### Supply chain and licensing

Registry observations on 2026-12-11: [U1, U2, U9]

- `latest` is 8.14.1, published **2026-12-04T12:42:33.868Z**, approximately seven days old. Neither examined version is marked deprecated; the candidate tarball was downloadable. No superseding stable release was advertised.
- The version metadata's maintainer lists and repository identity are unchanged. The source history does remove one collaborator from the README; this is a disclosed project change, not evidence of npm ownership transfer. The release workflow change in this range updates its pinned setup-node action. [U7]
- Both versions carry registry signatures under key ID `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. All four advertised signatures verified using Node's crypto verifier, the registry's public key and the signed `name@version:integrity` message. Both downloaded tarballs independently matched their SHA-512 integrity values. [U1, U2, U10]
- The candidate attestation endpoint returns publication and SLSA v1 provenance statements. The provenance subject digest matches the downloaded tarball and names `nodejs/undici`, `.github/workflows/release.yml`, GitHub-hosted Actions and commit `25e65a1af44afaa2e1d4c616a5f66b0ed758145f` (the release commit). **The Sigstore certificate/transparency proof was inspected, not independently cryptographically verified end to end.** Registry-signature verification is not provenance verification. [U11]
- There are no `preinstall`, `install` or `postinstall` scripts. The unchanged `prepare` script is for source development; the product installs published packages with `npm ci --ignore-scripts`. Development dependency updates do not add production npm dependencies. [U1, U2; `scripts/build-core-runtime.sh`]
- MIT remains the package licence. Tarball comparison found the root MIT licence, fetch's nested MIT licence and Milo's nested ISC licence byte-identical. Vendored Milo implementation files are unchanged. No new files or removed files occur in the published package, and no new bundled dependency or licence obligation was found. Preserve the nested notices, not merely the package's top-level SPDX label. [U12, U13]

### Both archive targets and size

The npm tarball is identical for linux-amd64 and linux-arm64. It contains JavaScript, declarations and embedded portable WebAssembly (Milo), not native `.node`/`.so` modules or architecture-specific download hooks. No new per-target artifact is required. Native target builds are still necessary for the rest of the core closure. [U12, U13; `scripts/build-core-runtime.sh`]

| Package | Compressed bytes measured | Registry unpacked bytes | Files |
| --- | ---: | ---: | ---: |
| 8.12.4 | 547,266 | 2,185,656 | 218 |
| 8.14.1 | 563,578 | 2,234,319 | 218 |

A replacement adds 16,312 compressed download bytes and 48,663 unpacked package bytes. **A direct-only bump is not a replacement of the whole graph:** the lock experiment retained an additional 8.12.4 beneath Pi, adding its full package alongside 8.14.1. Final core archive sizes require rebuilding and cannot be inferred by adding gzip sizes. [U1, U2, U12, U13; scratch lock experiment below]

## 2. What the product must account for

### Blocking coordination: the Pi pin and bundle

`runtime/core/package-lock.json` pins `@earendil-works/pi-coding-agent` 1.9.0, whose published manifest requires **exactly** Undici 8.12.4. A scratch copy of the actual package files, changed only to direct `undici: 8.14.1`, was regenerated with:

```sh
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
```

It succeeded, changing only the root record, top-level Undici record and adding:

```text
node_modules/undici                                        8.14.1
node_modules/@earendil-works/pi-coding-agent/node_modules/undici 8.12.4
```

Moreover, Pi's digest-verified 1.9.0 tarball contains Undici implementation code in `dist/bundle/chunks/chunk-URSWQ4PP.js`. Its unbundled `dist/core/http-dispatcher.js` imports `undici`; its bundled dispatcher configures `EnvHttpProxyAgent`, disables HTTP/2, installs the global dispatcher and may install global fetch. The product worker launcher invokes `dist/bundle/cli.js`. The bundled ProxyAgent still assigns `opts.headers || {}` directly to its proxy-header storage, corroborating that the candidate's copy-before-mutation fix is absent. An npm override alone cannot rewrite already bundled implementation bytes. [U8; `runtime/core/agent-bin/pi`, `internal/daemon/pi_runtime_linux.go`]

Consequently, a direct-only bump improves the explicit iron-search transport but leaves SDK resolution and the bundled worker transport on the older dependency. Keeping these aligned, as `runtime/core/AGENTS.md` requires, avoids claiming security coverage that the active transport does not have. **The conductor should choose a compatible Pi release whose dependency and bundle include the fixes, then reassess the combined change.** A deliberately split transport or a carried rebuild/patch would instead require an explicit decision and additional tests. This report does not authorize either.

### Records to regenerate (after coordination)

- Update `runtime/core/package.json` and regenerate its `package-lock.json` with `--package-lock-only --ignore-scripts`; review every changed resolution, integrity and nested copy. Do not hand-edit Pi's locked dependency declaration to pretend it accepts a different version.
- Undici alone has no SHA-256 entry in `runtime/core/artifact-lock.json`; its upstream bytes are pinned by npm integrity. Do **not** regenerate Node, Taskfleet/workmux crate records, their licences or `browser-lock.json` merely for this npm bump. `web/package-lock.json` is a separate browser application graph and also needs no change solely for Undici.
- Rebuild each target's core archive. `scripts/core-runtime-build.py` retains package files/notices and generates file/component SHA-256s, `artifact.json`, archive SHA-256/size and closure records. Generate a fresh release manifest and independently approved manifest digest; do not reuse an old core archive.
- The existing carried source patch is `runtime/core/bridge-patch.json`, applied exactly once by `patch_bridge`; it does not patch Undici. Keep verifying it applies. There is no Undici patch to rebase.
- The release verifier does not hardcode an Undici version. No Undici-specific version constant needs changing. If coordination raises Pi, update the accepted Pi version in `internal/host/release_closure_linux.go` and its fixture, the daemon Pi SDK fixture package/lock as appropriate, and assess that release separately. Do not change Node or `CoreAgentTools` constants for Undici alone.

Sources: `scripts/build-core-runtime.sh`, `scripts/core-runtime-build.py`, `runtime/core/artifact-lock.json`, `runtime/core/browser-lock.json`, `internal/host/release_closure_linux.go`, `internal/host/release_closure_linux_test.go`, `internal/daemon/pi-device-test/package.json`, `docs/operations.md` (Build and verify runtime archives).

### Focused acceptance checks for the eventual bump

1. Regenerate the lock in isolation, inspect all Undici resolutions and verify registry signatures/provenance for the actual selected packages. Confirm both the SDK and bundled Pi transport versions, not just `npm ls`.
2. Build core with `scripts/build-core-runtime.sh --target linux-amd64 NEW_OUTPUT` and separately `--target linux-arm64` on native builders. Verify each with `OH_CORE_ARTIFACT_DIR=OUTPUT go test ./internal/host -run TestReleaseClosureBuiltCore`; use the repository's documented Go/Python prerequisites. Run `./scripts/test-focused.sh --area go --go-package ./internal/host` for closure/target regressions and `python3 scripts/test-profile-runtime-build.py` for lock/target rules.
3. Run `./scripts/test-web-search-iron.sh --iron-proxy PATH` against the pinned iron binary and changed runtime inputs: real Pi conversation and worker launches must search through the correct token/CA, reject a foreign token, stop after key removal and avoid key leakage. Include plain/no-iron fetch, abort and CA/address rotation checks against the built loader; successful import alone does not establish these.
4. If Pi changes, run its affected SDK/device/turn-mode/bridge tests and `./scripts/test-focused.sh --area go --go-package ./internal/daemon`. A pre-existing fixture lock is not evidence for the newly built transport.
5. Verify the complete core+integrations release manifest using `runtime-release`, including both target-specific deliveries. These tests are not installed-host, distinct-UID or real-provider qualification; the normal integrated release gate remains required.

Sources: `TESTING.md`, `scripts/test-web-search-iron.sh`, `docs/operations.md`.

## 3. Product features touched

- **Key-backed agent web search behind iron:** `runtime/core/web-search-loader.mjs` → `createExtension({ fetch: searchFetch })` → package `@open-habitat/pi-web-search`. The direct npm pin controls its explicit `proxiedFetch`/`ProxyAgent` path. Its no-iron branch calls `globalThis.fetch`, which Pi can replace; do not assume that branch uses the new direct dependency. [U8]
- **Pi network requests, proxy settings and model streaming:** Pi's `dist/core/http-dispatcher.js` and bundled equivalent configure its HTTP transport. Habitat launches/validates Pi through `internal/daemon/pi_runtime_linux.go`; delegated workers use `runtime/core/agent-bin/pi`. A coordinated Pi update can affect provider calls and extension fetch, not just web search. [U8]
- **Runtime delivery and verification:** `scripts/core-runtime-build.py` and `internal/host/release_closure_linux.go` inventory and verify changed npm bytes. This is not a Go HTTP-client, browser Chromium, browser frontend or integration-profile dependency upgrade.

## 4. New capabilities — proposals only

Upstream stabilizes `interceptors.decompress()` in 8.13.0 and adds `preserveHeaders` in 8.14.0. If the product later needs low-level compressed HTTP downloads with a decoded-size bound, a dedicated dispatcher could compose this interceptor, set `maxSize`, and decide whether original encoding/length headers are useful metadata. It must not present compressed lengths as decoded lengths. Existing fetch support does not need a new product feature for ordinary decompression. [U3, U5, U7]

8.14.0 adds retry `resume: false`, allowing failures after response headers to propagate instead of resuming with Range. A future streamed-download facility could expose an explicit restart/resume policy with truncation, cancellation and non-idempotent-body tests. Do not add retries to search or model calls as part of this bump. [U5, U7]

8.14.1 extends `maxRequestsPerClient` to HTTP/2. Future long-lived H2 transports could rotate connections with this limit after testing in-flight requests and reconnect behavior. Pi currently sets `allowH2: false`, so this does not immediately enable a Habitat feature. [U6–U8]

## 5. Evidence and limits

Completed: live registry/release/provenance inspection; full comparison metadata and relevant transport/API diffs; both published tarballs' SHA-512 checks; registry-signature cryptographic checks; package inventory/licence comparison; pinned Pi tarball integrity and transport inspection; isolated lock-only regeneration. The probe used Node 22.23.2/npm 10.9.8, **not** the shipped 22.23.5 build container. No product runtime build, ARM execution, native iron test or full Sigstore verification was performed. No pin, lock, metadata or product source was modified.

Report-only validation passed: `python3 scripts/validate-project-view.py` (17 pages) and `git diff --check`. The verdict is **needs-work**, not `hold`: there is no identified reason to reject 8.14.1 itself, but a mechanical direct pin change cannot meet the intended aligned runtime update.

## Upstream sources

- [U1: 8.12.4 registry metadata](https://registry.npmjs.org/undici/8.12.4)
- [U2: 8.14.1 registry metadata](https://registry.npmjs.org/undici/8.14.1)
- [U3: 8.13.0 release](https://github.com/nodejs/undici/releases/tag/v8.13.0)
- [U4: 8.13.1 release](https://github.com/nodejs/undici/releases/tag/v8.13.1)
- [U5: 8.14.0 release](https://github.com/nodejs/undici/releases/tag/v8.14.0)
- [U6: 8.14.1 release and security advisories](https://github.com/nodejs/undici/releases/tag/v8.14.1)
- [U7: complete tag comparison](https://github.com/nodejs/undici/compare/v8.12.4...v8.14.1) (also inspected through the GitHub compare API)
- [U8: pinned Pi 1.9.0 published artifact](https://registry.npmjs.org/@earendil-works/pi-coding-agent/-/pi-coding-agent-1.9.0.tgz)
- [U9: registry publication times and dist-tags](https://registry.npmjs.org/undici)
- [U10: npm registry signature keys](https://registry.npmjs.org/-/npm/v1/keys)
- [U11: 8.14.1 attestations](https://registry.npmjs.org/-/npm/v1/attestations/undici@8.14.1)
- [U12: 8.12.4 published artifact](https://registry.npmjs.org/undici/-/undici-8.12.4.tgz)
- [U13: 8.14.1 published artifact](https://registry.npmjs.org/undici/-/undici-8.14.1.tgz)
