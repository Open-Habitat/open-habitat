Verdict: safe-to-bump

# code-server 4.146.0 → 4.150.0

Assessed **2026-12-10, approximately 17:40 UTC**, against product commit
`142336fabd29606230506c909d00d713beb25aee`.

This is a mechanical **editor-profile artifact-lock update**, not a core Node
or npm upgrade. Both official candidate archives passed the existing normalizer.
The normalized amd64 editor started with the product's arguments, its bundled
Node, and the product extension present; health and workbench requests returned
HTTP 200. No required product adaptation was identified. This verdict authorizes
implementing and testing the bump, not advertising an unqualified profile or
claiming installed-host, browser, or arm64 execution acceptance. [R1–R5; U1, U7]

## 1. Installability

### Changes that matter

The complete wrapper comparison has 37 commits. It moves embedded Code OSS
1.146.0 → 1.150.0; the Code submodule moves from
`69047191fc427f2f92828279aae1d90d8eeda7ab` to
`c1c08d4bc39acf595a956a93846b9cd257d466af`. Intermediate release notes cover
4.149.0 and 4.149.1. The 4.150.0 release note itself only announces the Code
update, so it is insufficient on its own for this four-version jump. [U1–U3]

Relevant wrapper changes are heartbeat rescheduling while WebSockets remain
active, a first-open Explorer initialization race fix, empty-window fallback for
external file opening, quoted Forwarded-host handling, proxy path normalization,
and correct proxy-domain cookie matching. Signal termination of the inner process
now yields `128 + signal` rather than success. Habitat's process lifecycle already
handles exit; it does not depend on the erroneous success status. None removes a
CLI option Habitat supplies. Login persistence and custom icons are additive.
The corrected npm installer privilege check is not on Habitat's installation
path. [U2; R3, R4]

Proxy normalization is a deliberate behavior change, not a reason to preserve
path traversal. Habitat's relay strips its own prefix and removes the browser
Origin before forwarding to the Unix socket. Exercise normal workbench,
WebSocket, resource, and extension paths on the new bundle rather than assuming
the upstream fixes prove integration. The retained upstream remote-storage and
file-cache patches remain important to Habitat. [U2; R3, R4]

### Node and native dependencies

Both package versions require **Node major 24**. The upstream build pin changes
24.22.1 → 24.22.3; executing the candidate amd64 `lib/node` returned `v24.22.3`.
Habitat core pins **22.23.5**, which would not satisfy the npm package requirement,
but does not run this editor: the unchanged standalone `bin/code-server` executes
its adjacent `lib/node`. The profile normalizer also uses that Node for executable
JavaScript aliases. Keep that separation; do not override the engine check or
substitute ambient/core Node. The documented standalone Linux baseline is glibc
≥2.28 and GLIBCXX ≥3.4.21; Habitat targets Ubuntu 24.04. [U2, U4, U5, U7; R1, R2]

The npm postinstall entry remains `sh ./postinstall.sh`; its source changes here
are spelling corrections. Habitat downloads and normalizes prebuilt standalone
archives: it executes neither npm postinstall nor the upstream installer, and
requires no new host compiler or install-time native-module downloads. [U2, U4;
R2]

### Supply chain and dependency changes

At inspection GitHub latest and npm latest both named **4.150.0**, with no draft,
prerelease or npm deprecation marker. GitHub published at **2026-12-10 03:26:01
UTC**, npm at **03:47:50 UTC**: approximately fourteen hours of release exposure,
not a mature field-tested release. GitHub marks it immutable. Recheck withdrawal
and supersession when implementing. Both candidate tarball SHA-256 values were
independently computed and matched the release API. [U1, U4, U7]

- Version-level npm maintainer arrays and repository identity are unchanged.
  Publishing changes are explicit upstream workflow edits: scoped automation,
  disabling npm publishing-job dependency caches, a changed publisher App check,
  and attested GHCR promotion/SBOM work. These are not evidence of a repository
  transfer; image attestations do not authenticate these standalone tarballs.
  [U2, U4]
- Both old and new npm metadata carry signatures under registry key
  `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. All four listed signatures
  verified with Node crypto against the registry public key and each version's
  `name@version:integrity` message. This verifies signed npm metadata, not the
  separate standalone build. [U4, U6]
- Candidate npm publish and SLSA v1 attestations were fetched and decoded. Their
  subject SHA-512 agrees with npm integrity; provenance names the upstream
  repository, tag `v4.150.0`, `.github/workflows/publish.yaml`, and commit
  `1728082c60d40a36e4ded3a6f8e36432f4af3453`. The Sigstore certificate/transparency
  chain was **not independently verified**. No equivalent tarball attestation
  verification is claimed. [U6]
- Root runtime dependencies gain no names; the direct range change is i18next
  `^26.3.1` → `^27.2.7` (new minimum Node 22, satisfied by bundled Node 24).
  The wrapper lock also changes cross-spawn, minimatch, and development tooling.
  This is not a complete description of the embedded Code dependency graph.
  [U2, U4]

Inspection of the actual amd64 trees found the SDK namespace transition from
`@github/copilot-sdk` to **`@microsoft/copilot-sdk`**, with the candidate shipping
**2.0.10-unstable.48192117278.g64d038d**, plus its target-specific native package.
Do not describe that transitive package as stable merely because code-server is
stable. Its registry metadata identifies `github/copilot-agent-runtime`, declares
MIT, supplies registry signatures, and has no `dist.attestations` field. The
namespace is therefore explained, but it does not acquire separate provenance
from the wrapper. Upstream removes its Copilot patch and switches to Code's
current extension build task. [U2, U7, U8]

Other observed changes include Copilot extension 0.74.0 → 0.78.0, node-pty
1.2.0-beta.18 → beta.19, devcontainers CLI 0.88.0 → 0.91.0, TextMate 9.3.2 → 9.4.1,
and xterm beta updates. New package paths include `@vscode/diff` 0.0.2-175,
`lossless-json` 4.3.3, and built-in `pdf-preview` 10.0.0. These are reasons to
exercise the actual editor, not changes to Habitat's separate terminal engine.
The embedded Code source diff was not exhaustively audited; shipped manifests,
notices, wrapper patches and integration behavior were inspected. [U7]

### Licences

Code-server remains MIT. Comparing the old and candidate amd64 archives found
**no changed bytes in retained same-path licence/notice files**, including root
LICENSE and ThirdPartyNotices.txt. No retained package's manifest licence field
changed. The new SDK, diff, JSON and PDF extension manifests declare MIT.
New notice-bearing paths include PDF CMap/font notices, Unicode terms alongside
the native SDK, and TextMate third-party notices. The inventory found 288 old and
289 candidate licence/notice-named files per inspected amd64 tree; this is a
filename heuristic (including an icon), not a complete legal inventory. [U4, U7]

**The bundle is not uniformly MIT.** In particular,
`lib/vscode/node_modules/@vscode/copilot-api/LICENSE` and
`COPILOT_CHAT_EXTENSION_LICENSE.md` already exist in 4.146.0 and are byte-identical
in 4.150.0. They contain product/use and redistribution restrictions; an unchanged
root MIT notice does not supersede them. This comparison found no newly changed
restrictive terms; it does not independently establish the existing profile's
redistribution permission or provider entitlement. Preserve every nested notice,
not just the two root files referenced by the lock. The operator guide already
requires excluding a profile whose redistribution closure is unqualified.
Any unresolved existing qualification remains unresolved after this bump. [U7;
R2, R5]

### Both archive targets

| Target | 4.146.0 compressed bytes | 4.150.0 compressed bytes | Candidate sum of tar member sizes |
| --- | ---: | ---: | ---: |
| linux-amd64 | 266,502,310 | 221,715,895 | 620,262,726 |
| linux-arm64 | 266,539,939 | 222,272,606 | 604,014,761 |

Old sizes come from release metadata; candidate sizes and inventories were
checked against downloaded bytes. Tar member sizes are not filesystem allocation
or normalized archive sizes. The existing normalizer produced archives of
219,849,217 bytes (amd64) and 220,852,745 bytes (arm64) in this run. [U1, U7; R2]

Candidate lock values, independently verified against downloaded bytes:

```text
linux-amd64
  prefix: code-server-4.150.0-linux-amd64
  sha256: d3f85e164e984c41c763fe15583a3c12644849fa353f10a04c48e96a5a4ff210
linux-arm64
  prefix: code-server-4.150.0-linux-arm64
  sha256: be3c30e6e4269081324c52347035f1cb50a9f2f7ff22ede7fe5a20a9a8894b59
```

Each target downloads its corresponding official tarball, not the npm package.
Native payloads include Node, argon2, node-pty, watcher, kerberos, sqlite3, spdlog,
watchdog, SDK runtime and ripgrep. The arm64 SDK additionally includes an x64
ripgrep; both bundles retain some Windows-specific dormant modules. The product's
platform tests explicitly allow multi-platform bundled dependencies rather than
rejecting every foreign executable found recursively. Native arm64 execution is
still unverified; successful cross-target normalization only proves packaging.
[U7; R2, R6]

## 2. What the bump must change and prove

Change only the editor artifact lock's version and both target URL/prefix/SHA-256
triples. Rebuild both editor profiles so file digests, modes, component identity,
licence references, retained artifact lock, archive checksum, and `artifact.json`
are regenerated. Include each new archive in the matching target release's
manifest generation and closure verification. Old editor archives or manifests
cannot stand in for the changed inputs. [R1, R2, R5]

**No regeneration is required** of core/integrations package-lock.json, the web
lock, browser-lock.json, Rust Cargo/crate licence records, or core Node/Pi version
constants. This editor is inventoried as one `native` component, not installed
from a product npm lock. No hardcoded 4.146.0 editor acceptance constant was found
in the release verifier. Upstream lockfiles/notices within the downloaded tree
come with that tree. Habitat carries no source patch to code-server; its separate
built-in extension and executable-alias normalization must remain functional.
Upstream `patches/` are already compiled into the release. [R1–R3, R6; U2]

Focused implementation evidence:

1. Run `python3 scripts/test-profile-runtime-build.py`; build editor with
   `scripts/build-profile-runtime.sh --target linux-amd64 editor "$OUTPUT"` and
   the equivalent `--target linux-arm64` command, with fresh absolute output paths. Verify both
   complete release closures with `cmd/runtime-release`, including platform and
   manifest digest checks. Profile normalization alone is not full verification.
   [R2, R5, R6]
2. Use `scripts/test-focused.sh --area go --go-package ./internal/daemon`, then
   the gateway and host packages. Relevant cases include editor startup/stop,
   relay upgrades, file opening, session-bound grants, separate-origin isolation,
   release closure inventory, executable architecture, and npm CPU constraints.
   These include synthetic peers; they do not prove the real new workbench.
   [R3, R4, R6, R7]
3. Run the focused `web/tests/workspace-editor.spec.ts` through the browser
   wrapper with `BROWSER_HOST_CODE_SERVER` pointing at the normalized candidate.
   Ensure `@native-editor-tree` and `@native-editor-cache` actually run rather
   than skip. Exercise external file changes, resource freshness, file-link
   activation through the built-in extension, frame reconnection and stop, and
   a terminal/search operation using native modules. Repeat native smoke on
   arm64; do not infer ABI compatibility from amd64. [R3, R7, R8]
4. Keep mapped-user and licence qualification separate from these smoke tests.
   Do not claim real account isolation or provider authorization from same-UID
   HTTP success. The integrated release gate remains the conductor's step, not
   a research-worker prerequisite. [R5, R7]

## 3. Product features touched

- **Workspace VS Code editor:** `internal/daemon/editor_linux.go` selects the
  pinned launcher, prepares built-ins, starts the private Unix-socket service,
  sets remote storage/cache/lifetime flags, and handles file opening and stop.
  `editor_settings_linux.go` seeds native preferences; `editor-extension/`
  connects Habitat file links to the focused native editor. [R3]
- **Isolated editor origin and authenticated relay:**
  `internal/gateway/editor_linux.go`, `editor_bridge.js`, and daemon relay
  handlers carry HTTP/WebSockets and enforce the app-session boundary. Upstream
  login cookies must not become a second Habitat authority. [R3, R4]
- **Browser frame and lifecycle:** `web/src/app/WorkspaceEditor.tsx` and
  `web/src/app/editor.ts` manage explicit opening, separate-origin handshake,
  grants, file navigation and stop. [R8]
- **Optional runtime delivery:** `internal/host/apply_generation_linux.go`
  publishes the selected profile's launcher path; the profile builder and
  release verifier inventory and authenticate its bytes. [R2, R6]

The lightweight Habitat editor and its file API are separate implementations;
upgrading code-server does not automatically add the new Code features to them.
Likewise the native editor's integrated terminal is not Habitat's tmux-backed
terminal. [R3, R8]

## 4. Capability proposals, not bump scope

- **Native PDF preview:** the new built-in extension could support opening PDFs
  directly in the VS Code view. Validate renderer/resource behavior on the
  separate origin, large-file handling, and native file-link routing first.
  Extending the lightweight editor would be separate product work, not an
  automatic effect of this pin. [U7; R3, R8]
- **Matching editor/PWA icon:** upstream `--app-icon` accepts PNG/SVG. A later
  branding change would package an approved asset, pass its absolute path from
  the daemon, and verify workbench/manifest behavior. This is optional and should
  not be folded into dependency maintenance. [U2; R3]
- **Copilot/agent-runtime integration:** the updated embedded SDK and extension
  are not a Habitat capability promise. Supporting them explicitly needs a
  separate provider/entitlement and data-flow decision, qualification of the
  preview SDK, and tests for authentication and isolation. Do not silently
  promote it to a product dependency contract. [U7, U8; R3–R5]
- **Persistent upstream login cookies:** not useful under Habitat's existing
  `--auth none`. Keep session policy in the gateway; do not add competing editor
  authentication merely because an upstream flag exists. [U2; R3, R4]

## 5. Evidence and limits

Performed in disposable scratch without changing any product pin or lock:

- Downloaded old amd64 and both candidate standalone archives; all three computed
  SHA-256 values matched the pinned/release metadata. Compared package manifests
  and licence/notice files; inspected the complete wrapper comparison, registry
  metadata, signature verification and decoded provenance described above.
- Ran `scripts/editor-runtime-build.py` twice against a scratch candidate lock:
  **both targets passed**. No patch or builder change was needed.
- Started normalized amd64 with the production flags and copied product extension
  beside the upstream built-ins in a synthetic private home. Bundled Node and
  editor versions matched expectations; socket permissions were **0600**;
  `/healthz` and a folder workbench request both returned **200**. The process
  group was stopped afterward. This does not prove browser extension activation,
  WebSockets, native terminal interaction, systemd lifecycle or user separation.
- `python3 scripts/test-profile-runtime-build.py`: **16 tests passed**.
- `python3 scripts/validate-project-view.py` and `git diff --check`: run for this
  research-only change before commit.

Not run: complete product release closure verification, real-browser journeys,
arm64 execution, full Go suites, the clean gate, or independent Sigstore/tarball
attestation verification. No observed regression, new restrictive licence delta,
or required product contract adaptation justified `needs-work` or `hold`.
Re-evaluate if focused implementation checks fail; do not broaden this report's
limited smoke evidence into release acceptance.

## Sources

Upstream sources were fetched on 2026-12-10. Archive observations refer to the
exact digest-checked official bytes, not a local installation.

- **U1 — Releases/latest and asset metadata:**
  `https://api.github.com/repos/coder/code-server/releases/tags/v4.150.0`,
  `https://api.github.com/repos/coder/code-server/releases/tags/v4.146.0`,
  `https://api.github.com/repos/coder/code-server/releases/latest`, and
  `https://github.com/coder/code-server/releases/tag/v4.150.0`.
- **U2 — Complete wrapper comparison**, including changelog, source, patches,
  workflows, Node pin and dependency lock:
  `https://api.github.com/repos/coder/code-server/compare/v4.146.0...v4.150.0`.
- **U3 — Embedded Code identity:** U2's `lib/vscode` gitlink and
  `https://raw.githubusercontent.com/microsoft/vscode/c1c08d4bc39acf595a956a93846b9cd257d466af/package.json`.
- **U4 — npm version metadata:** `https://registry.npmjs.org/code-server`
  (the two version records, timestamps and dist-tags).
- **U5 — Standalone requirements:**
  `https://raw.githubusercontent.com/coder/code-server/v4.150.0/docs/install.md`.
- **U6 — Registry keys and provenance:**
  `https://registry.npmjs.org/-/npm/v1/keys` and
  `https://registry.npmjs.org/-/npm/v1/attestations/code-server@4.150.0`.
- **U7 — Official standalone contents:**
  `https://github.com/coder/code-server/releases/download/v4.150.0/code-server-4.150.0-linux-amd64.tar.gz`,
  `https://github.com/coder/code-server/releases/download/v4.150.0/code-server-4.150.0-linux-arm64.tar.gz`, and
  `https://github.com/coder/code-server/releases/download/v4.146.0/code-server-4.146.0-linux-amd64.tar.gz`.
- **U8 — Embedded SDK metadata:**
  `https://registry.npmjs.org/@microsoft%2fcopilot-sdk/2.0.10-unstable.48192117278.g64d038d`.
- **R1 — Product pins:** `runtime/profiles/editor/artifact-lock.json`,
  `runtime/core/artifact-lock.json`, and their scoped `AGENTS.md` files.
- **R2 — Packaging:** `scripts/build-profile-runtime.sh`,
  `scripts/download-profile-inputs.py`, `scripts/editor-runtime-build.py`,
  `scripts/profile-runtime-build.py`, `scripts/test-profile-runtime-build.py`.
- **R3 — Native editor:** `internal/daemon/editor_linux.go`,
  `editor_settings_linux.go`, `editor-extension/`, and `editor_linux_test.go`.
- **R4 — Relay:** `internal/gateway/editor_linux.go`, `editor_bridge.js`,
  and `editor_linux_test.go`.
- **R5 — Qualification:** `docs/operations.md`, “Build and verify runtime
  archives (development releases)”.
- **R6 — Release acceptance:** `internal/host/release_closure_linux.go`,
  `release_closure_linux_test.go`, `platform_linux_test.go`,
  `apply_generation_linux.go`, and `cmd/runtime-release/`.
- **R7 — Test contracts:** `TESTING.md`, `scripts/test-focused.sh`.
- **R8 — Product/browser integration:** `web/src/app/WorkspaceEditor.tsx`,
  `web/src/app/editor.ts`, `web/tests/workspace-editor.spec.ts`,
  `web/lab/probe-editor-engines.mjs`.
