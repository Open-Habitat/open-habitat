Verdict: safe-to-bump

# code-server 4.146.0 → 4.149.0

Assessed on 2026-12-06 against repository commit `7aacaefc9`. This is a mechanical **standalone editor archive** update, not an npm installation or a core Node upgrade. Both candidate archives passed the existing normalizer with a scratch-only candidate lock; the normalized amd64 editor started with the daemon's current flags and served its health endpoint over a mode-0600 Unix socket. No product adaptation was identified. Native arm64 execution and real browser qualification remain bump checks, not results of this research.

## 1. Installability and supply chain

### Changes and requirements

The complete code-server comparison contains 27 commits and 70 changed files. Code advances from 1.146.0 to 1.149.0. No removed Habitat CLI option was found. Relevant changes are path-proxy dot-segment normalization and rejection of escapes from a configured absolute-proxy base, quoted `Forwarded` host parsing, a first-open workspace Explorer race fix, a heartbeat fix preventing active WebSockets from being mistaken for idle, and external-CLI file opening falling back to an empty window. Login cookie persistence becomes configurable. These do not require changing Habitat's socket relay or authentication contract. Habitat supplies `--auth none`; upstream login-cookie policy is not its session policy. Sources: [S1–S3], `internal/daemon/editor_linux.go`, `internal/gateway/editor_linux.go`.

Both archives declare `engines.node: "24"`; their bundled executable advances **24.22.1 → 24.22.3**, confirmed by executing each amd64 Node. Habitat core pins **22.23.5**, which would not satisfy code-server's npm requirement, but is not used here: `bin/code-server` executes its adjacent `lib/node`, and Habitat's alias normalizer preserves that choice. Do not replace it with core or ambient Node. Upstream's npm postinstall still checks Node 24, installs Code/extension dependencies and creates aliases; Habitat neither runs it nor installs npm dependencies for this profile. No new build-host compiler requirement is introduced by consuming the standalone archives. Sources: [S3, S4], downloaded archive `package.json`, `bin/code-server`, `postinstall.sh`; `scripts/editor-runtime-build.py`, `runtime/core/artifact-lock.json`.

### Authenticity, age and ownership

At approximately 17:23 UTC on 2026-12-06, GitHub still reported 4.149.0 as latest, immutable and non-prerelease, published **2026-12-06 16:08:47 UTC**: only about 74 minutes old. Its commit is `cac7a020a180dab915bf11ba65615bf1c29c18d3`; the release page displays GitHub's verified commit signature. All four old/new target archive SHA-256 values were independently computed and matched GitHub release metadata (old values also match the product lock). This establishes byte identity, not an independent security audit or broad regression soak. Sources: [S1, S2, S5].

The **candidate npm version endpoint returned HTTP 404** twice during research. Consequently candidate npm maintainer, registry signature and provenance attestation verification is unavailable, not passed. The old 4.146.0 npm metadata has registry signatures and a SLSA v1 provenance endpoint; presence was inspected, signatures were not cryptographically verified. This is not a blocker for the GitHub standalone route, but do not claim the new npm package is published or attested. No code-server repository transfer was observed. Upstream publishing changes disable npm publishing-job dependency caching, scope automation credentials, and introduce attested GHCR image promotion; those container attestations are not attestations for these tarballs. Sources: [S3, S6].

### Dependencies and licensing

The root MIT licence and root `ThirdPartyNotices.txt` are byte-identical across old/new archives on both targets. All package manifests present at the same path retain their licence declarations. The direct runtime dependency change is `i18next` 26.7.2 → 27.2.7 (new minimum Node 22, satisfied by bundled Node 24); transitive `cross-spawn` changes 7.0.6 → 7.1.2. The Code bundle changes terminal xterm packages, TextMate 9.3.2 → 9.4.0 and Copilot extension 0.74.0 → 0.77.0. Sources: [S3, S5], archive package/notice comparison.

Notable new package paths are `@microsoft/copilot-sdk` and its target-specific runtime **2.0.3**, replacing the corresponding `@github/copilot-sdk` paths; `@vscode/diff` **0.0.2-154**; `lossless-json` **4.3.3**; and built-in `pdf-preview` **10.0.0**. Their top-level manifests declare MIT. The new SDK's archive and npm metadata both identify the upstream `github/copilot-agent-runtime` repository; npm metadata supplies a registry signature but no `dist.attestations`. This namespace change was inspected rather than treated as an unexplained extra dependency. Upstream drops its Copilot build patch and invokes the current Code build task instead. Sources: [S3, S5, S7].

Licence/notice-named files increase from 288 to 294 per target. New PDF preview font/CMap notices contain BSD-style redistribution and attribution conditions; the TextMate third-party notice changes. The builder retains these nested files even though only the two root notices are listed as component licence anchors. Preserve the whole upstream tree: the root MIT label is not a blanket relicensing of Node, fonts, native libraries or bundled extensions. Package declaration comparison and notice inspection found no new restrictive licence condition; this is not an exhaustive legal opinion on every embedded binary or provider service entitlement. Sources: [S5], archive notice inventory; `scripts/editor-runtime-build.py`, `docs/operations.md`.

### Target effects

Sizes below are bytes. Expanded size is the sum of regular-file tar member sizes, not installed disk usage or normalized archive size. Source: downloaded assets in [S5].

| Target | Old download | New download | Old expanded | New expanded |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 266,502,310 | 264,660,431 | 750,407,809 | 738,366,709 |
| linux-arm64 | 266,539,939 | 262,047,304 | 726,894,244 | 705,968,408 |

Candidate digests:

- amd64: `2a6afc1696d11214b03ac6114e7a46e87d6454efb022f9d5bee4d1fd10e510c1`
- arm64: `f9b22c68c3a6a4ecacd06ff6ad800f2913af33c6c87dfa5715f0b54fedbc7067`

Each target has its own official archive and prefix `code-server-4.149.0-linux-<arch>`. Native code remains in bundled Node, argon2, node-pty, watcher, kerberos, sqlite3, spdlog, watchdog and Copilot runtimes, plus bundled tools such as ripgrep. The Copilot SDK native runtime path changes namespace. Archives also contain dormant foreign-platform addons (for example Windows debugger modules), so merely finding another architecture's file is not proof of a packaging defect. Habitat's existing platform tests explicitly accommodate such bundles. No install-time per-target download is needed by the profile normalizer. Both target normalizations succeeded; amd64 execution does not prove arm64 ABI compatibility. Sources: [S5], archive inventory; `internal/host/platform_linux_test.go`, `scripts/build-profile-runtime.sh`.

## 2. Bump work and proof

Update only the editor artifact lock's version and both target URL/prefix/SHA-256 records initially. Rebuild each editor archive and regenerate its `artifact.json` component/file hashes, sizes and retained notices; include it in a fresh target-specific release manifest and run full archive closure verification. A fresh manifest digest is required. Neither source inspection nor a successful normalizer alone qualifies a delivered profile. Sources: `runtime/profiles/editor/artifact-lock.json`, `scripts/editor-runtime-build.py`, `scripts/profile-runtime-build.py`, `docs/operations.md` (Build and verify runtime archives).

**Not applicable to this bump:** core/integrations `package-lock.json`, web npm lock, browser lock, Rust tool Cargo/crate licence records, Pi/Node version constants. The editor is a `native` closure component; no hard-coded 4.146.0 editor acceptance constant was found in the release verifier. Upstream dependency locks and notices shipped inside the archive change with its bytes, not through a product npm install. Habitat carries no source patch against code-server; its separate built-in file-opening extension and executable-alias normalization must continue to work. Upstream `patches/` are already compiled into the release. Sources: `internal/host/release_closure_linux.go`, `scripts/editor-runtime-build.py`, `internal/daemon/editor-extension/`, [S3].

Focused bump checks:

1. `python3 scripts/test-profile-runtime-build.py`; build editor with `scripts/build-profile-runtime.sh --target linux-amd64 editor <fresh-absolute-output>` and separately `linux-arm64`; verify target-specific manifests with the release helper. Inspect native executable architecture and retained nested notices.
2. Focused Go checks for `./internal/host`, `./internal/daemon` and `./internal/gateway`, especially release closure/platform, editor launch environment/arguments, socket/relay, frame isolation and session revocation tests.
3. Run `scripts/test-focused.sh --area browser --spec workspace-editor.spec.ts` with `BROWSER_HOST_CODE_SERVER` naming the candidate launcher for the native Explorer and cache cases. Verify file links at line, remote storage/reconnect, Markdown/PDF webviews, file changes and terminal launch. Stand-in-only passes do not prove Code compatibility.
4. On native arm64, repeat candidate startup and real editor/terminal/file-watcher checks; on both targets verify active WebSockets survive the configured idle period and a truly idle editor exits. Existing distinct-UID editor tests remain the security-boundary evidence, not this same-UID smoke test.

Sources: `TESTING.md`, `web/tests/workspace-editor.spec.ts`, `internal/daemon/editor_linux_test.go`, `internal/gateway/editor_linux_test.go`.

## 3. Product surfaces touched

- Optional editor packaging and activation: `scripts/editor-runtime-build.py`, `scripts/build-profile-runtime.sh`, `internal/host/apply_generation_linux.go` writes the selected `editor.json` launcher.
- Per-person editor process, Unix socket, idle lifetime, extension placement, file-opening queue and relay: `internal/daemon/editor_linux.go`, `editor_settings_linux.go`, `editor-extension/extension.js`.
- Separate-origin authenticated HTTP/WebSocket/frame bridge and revocation: `internal/gateway/editor_linux.go`, `editor_bridge.js`.
- Embedded VS Code selection, iframe lifecycle and conversation file links: `web/src/app/WorkspaceEditor.tsx`, `web/src/app/editor.ts`.

The product's separate lightweight browser editor is not implemented by code-server; its own document-editing behavior is not automatically upgraded by this pin. Sources: the named files and `web/tests/workspace-editor.spec.ts`.

## 4. Capabilities for later consideration, not bump scope

- **PDF preview inside VS Code:** the new built-in PDF extension is already in the archive. Qualify its worker/webview loading through the isolated editor origin and file-opening bridge before promising it as a product capability. Any extension to Habitat's separate lightweight preview needs separate implementation. Source: [S5], `lib/vscode/extensions/pdf-preview/package.json`.
- **External CLI opens into an empty window:** upstream now offers a better fallback. A future agent-facing “open this file in VS Code” command could use it, but needs explicit workspace/session routing and multi-window tests; do not replace Habitat's line-aware built-in extension in this bump. Sources: [S1, S3], `internal/daemon/editor-extension/extension.js`.
- **Persistent code-server login cookies:** not useful under Habitat's `--auth none`. Do not add a competing login or authority; changing Habitat session persistence would be a separate gateway policy decision. Sources: [S1, S3], `internal/daemon/editor_linux.go`.

## 5. Evidence and limits

Executed successfully: four official archive downloads with SHA-256 comparison; old/new package and notice inventory on both targets; both candidate normalizations using a scratch-only lock; all **16** profile-builder tests; amd64 normalized `--version`/`--help`; startup using the production daemon argument set with existing upstream built-in extensions, `/healthz` returning HTTP 200 and socket mode 0600. The health payload was idle (`expired`, heartbeat 0), not proof of an active browser session. All runtime state was disposable synthetic state.

Not executed: real browser journeys, arm64 binaries, complete release-manifest closure, signature/attestation cryptographic verification, distinct-UID tests or idle/reconnect duration tests. These remain explicit bump/release qualification work. The release's very short age and absent candidate npm metadata are limitations, not evidence of a known regression. No pin, lock, product source or issue metadata was changed by this research. Documentation validation: `python3 scripts/validate-project-view.py` passed (15 pages); `git diff --check` passed.

## Upstream sources

- S1 — Release notes: https://github.com/coder/code-server/releases/tag/v4.149.0
- S2 — Release identity/latest: https://api.github.com/repos/coder/code-server/releases/tags/v4.149.0 and https://api.github.com/repos/coder/code-server/releases/latest
- S3 — Full wrapper/source/patch/workflow diff: https://api.github.com/repos/coder/code-server/compare/v4.146.0...v4.149.0 (including Code submodule 69047191fc427f2f92828279aae1d90d8eeda7ab → fd90a6deb021003d28f232fd2199a70348aa3d28). The nested Code repository's full source diff was not independently audited; its shipped package manifests and notices were compared.
- S4 — Node/build inputs: https://github.com/coder/code-server/blob/v4.149.0/.node-version and https://github.com/coder/code-server/blob/v4.149.0/ci/build/build-release.sh
- S5 — Official old/new assets and metadata: https://github.com/coder/code-server/releases/tag/v4.146.0 and S1; filenames `code-server-{4.146.0,4.149.0}-linux-{amd64,arm64}.tar.gz`. The digest and inventory observations above were made from these downloaded bytes, not inferred from notes.
- S6 — Registry endpoints: https://registry.npmjs.org/code-server/4.146.0 and https://registry.npmjs.org/code-server/4.149.0 (candidate 404 at assessment time).
- S7 — New SDK registry metadata: https://registry.npmjs.org/@microsoft%2fcopilot-sdk/2.0.3
