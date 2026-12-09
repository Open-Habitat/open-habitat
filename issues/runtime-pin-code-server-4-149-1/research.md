Verdict: safe-to-bump

# code-server 4.146.0 → 4.149.1

Assessed 2026-12-09 against product commit `cfb758567c4fc8bff1b9a95fc0394dd5928a7e2b`.
This is a mechanical **editor-profile artifact-lock update**, not an npm update
or a core Node upgrade. Both candidate archives passed the existing normalizer;
the normalized amd64 editor started with the product's arguments and bundled
Node. No required product adaptation was found. This is permission to implement
and test the bump, not installed-host or browser qualification.

## 1. Installability and upstream changes

### Compatibility

The release advances Code OSS from 1.146.0 to 1.149.1. The code-server comparison
contains 35 commits; intermediate published code-server releases are 4.149.0 and
4.149.1, not a series of 4.147/4.148 releases. The VS Code submodule advances from
`69047191fc427f2f92828279aae1d90d8eeda7ab` to
`b26542a094470aaf60ce086474e7ff20588b3d0f`. [U1–U3]

Relevant behavior changes:

- The heartbeat timer keeps checking active WebSockets instead of occasionally
  stopping after a clock/timer race. This directly benefits Habitat's idle editor.
- First remote-workspace opening no longer races into an empty Explorer.
- External file-opening falls back to a window without a folder before failing.
- A signal-killed inner process now produces exit status `128 + signal`, rather
  than success. Habitat's daemon already treats editor process exit as lifecycle
  termination; it does not depend on the erroneous zero status.
- The built-in `/proxy/<port>/...` normalizes dot segments and refuses escape
  from a configured proxy base. Quoted `Forwarded` hosts and proxy-domain cookie
  matching are corrected. Preserve normal paths in smoke tests; do not rely on
  unnormalized traversal behavior.
- `--app-icon` and `--cookie-max-age-seconds` are additive. Neither is required
  by Habitat. Its editor uses `--auth none` behind its own authenticated relay.
- The installer fixes unnecessary sudo escalation. Habitat does not execute
  that installer. The pnpm migration and removal of npm shrinkwraps already
  happened in the **currently pinned 4.146.0**, not in this bump. [U1–U3; R2–R4]

Both npm manifests require Node major **24**. Core pins **22.23.5**, which would
not satisfy that requirement if used to run the npm package. That is not the
installation path: `bin/code-server` explicitly executes its sibling `lib/node`;
this launcher is unchanged. Upstream's Node pin changes **24.22.1 → 24.22.3**,
and the candidate amd64 executable actually reported `v24.22.3`. Do not replace
that Node with core's Node or regenerate core locks for this update. The documented
standalone Linux baseline remains glibc ≥2.28 and GLIBCXX ≥3.4.21; the product
supports Ubuntu 24.04. [U3–U5; R1–R3]

### Supply chain

At inspection, GitHub's latest stable release and npm's `latest` both named
4.149.1. GitHub published it **2026-12-09 00:36:12 UTC**, npm at
**00:53:09 UTC**. The download/smoke inspection finished around 03:08 UTC, so
this was only about 2½ hours old: there is little field exposure. It was not
marked prerelease, draft, deprecated or superseded in the fetched metadata.
Recheck latest/withdrawal status when implementing rather than treating this
observation as permanent. [U1, U6]

- The npm repository URL and version-level maintainer arrays are unchanged.
  The release workflow changes its publishing GitHub App identity, explicitly
  updates its expected author check, disables publishing-job package caches,
  and adds a separate attested GHCR promotion path. These are visible upstream
  changes, not an unexplained repository transfer. Docker promotion is not
  Habitat's tarball delivery path. [U3, U6]
- Both npm versions carry registry signatures under key
  `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`.
  Every listed signature verified with Node crypto against the registry key and
  the signed `name@version:integrity` message. This verifies metadata signatures,
  not all upstream build behavior. [U6, U7]
- The candidate's npm attestation endpoint returns publish and SLSA v1 statements.
  The decoded provenance binds the package SHA-512 to
  `coder/code-server`, tag `v4.149.1`, `.github/workflows/publish.yaml`, and commit
  `d649fa2ab3a2dc896ec4ebcb2084fd37b9214aff`. Its subject digest equals npm's
  integrity value. **The Sigstore certificate/transparency chain was not
  independently verified.** npm provenance is not proof of the separate GitHub
  standalone tarballs. GitHub attestation verification was attempted for both
  tarballs but the available `gh` lacks the `attestation` command. [U6–U8]
- Both downloaded candidate tarballs match the release API's SHA-256 values
  below. The release page labels the release immutable. [U1, U9]
- Root npm dependencies gain no new names; `i18next` moves from range `^26.3.1`
  to `^27.2.7`. The packaged tree also updates `cross-spawn` 7.0.6 → 7.1.2.
  The postinstall entry remains `sh ./postinstall.sh`; its source diff is only
  spelling corrections. The standalone profile builder never runs it. [U3,
  U6, U9; R2]

The embedded Code tree is not unchanged: its Copilot SDK moves from the
`@github/copilot-sdk` 1.0.30-preview.0 packages to
`@microsoft/copilot-sdk` 2.0.3, Copilot extension 0.74.0 → 0.77.0, xterm packages
advance, and `vscode-textmate` moves 9.3.2 → 9.4.0. New packages include
`@vscode/diff` and `lossless-json`; a built-in `pdf-preview` extension appears.
These changes were observed in the actual archives, not inferred from npm's
root dependency list. Upstream drops its Copilot build patch; this is not a
Habitat patch to reapply. [U3, U9]

### Licences and notices

Code-server remains MIT. Comparing both versions' actual amd64 archives found
no changed bytes in any retained same-path licence/notice file, including the
root `LICENSE`, root `ThirdPartyNotices.txt`, and Copilot's MIT `LICENSE.txt`.
Package declarations for the new SDK, diff and JSON dependencies are MIT.
There are 288 licence/notice-named files per old target and 294 per candidate
target; candidate notice content agrees across targets apart from the
architecture-specific SDK path. [U6, U9]

New retained material includes the PDF preview's Adobe CMap and Foxit font
redistribution notices, the SDK's Unicode notice, and TextMate's third-party
notices. The two inspected PDF notices permit source/binary redistribution
subject to notice preservation and non-endorsement conditions. Retain the
entire upstream tree: the unchanged root notice alone is not the complete
licence evidence. This review found no new restrictive licence requiring a
product decision; it is a comparison of supplied declarations/notices, not an
independent audit of every minified dependency. [U9; R2]

### Targets and size

Actual downloaded bytes, checked against GitHub asset metadata:

| Target | 4.146.0 compressed bytes | 4.149.1 compressed bytes | Candidate regular-file bytes before normalization |
| --- | ---: | ---: | ---: |
| linux-amd64 | 266,502,310 | 264,664,663 | 738,377,115 |
| linux-arm64 | 266,539,939 | 262,050,092 | 705,978,814 |

Candidate SHA-256 pins:

- amd64: `28d330e82b77898d1340e8cc1cd9a811b5e6134e321120a93ae8f92e0241e2fe`
- arm64: `4892a40b95b68cf3b839dff4b4e73eba1dbf8fc574a485604f735b635ff655a1`

Each target downloads its own `code-server-4.149.1-linux-<arch>.tar.gz`, with
that same basename as its extraction prefix. Both carry Node, native argon2,
node-pty, filesystem watcher, SQLite, spdlog, Kerberos and ripgrep assets;
Copilot SDK native assets also differ by architecture. Do not mix the archives,
rebuild addons with core Node, or discard foreign-platform files merely because
they occur inside a bundled extension. The old archives already contained such
files. Both candidate archives normalized successfully without changing the
builder; resulting editor archives were 262,354,733 and 260,537,166 bytes
respectively. Arm64 execution was **not** tested. [U9; R2]

## 2. Exact bump surface and checks

Change only `runtime/profiles/editor/artifact-lock.json`: version, both target
URLs, both prefixes and both digests. The candidate lock used for this research
was a scratch copy; the committed lock remains unchanged. [R1]

Rebuild `editor.tar.gz` and `artifact.json` for **both** targets with
`scripts/build-profile-runtime.sh --target TARGET editor NEW_ABSOLUTE_OUTPUT_DIRECTORY`. The normalizer retains the artifact
lock, all upstream licence files and notices, and regenerates complete
file/component digests and modes. Include the new descriptor and archive in
each target's freshly generated release manifest; do not reuse an old editor
archive or old manifest digest. [R2, R3]

Not part of this bump:

- No product `package-lock.json`: editor is inventoried as one `native`
  component, not installed through the core npm lock. Its upstream pnpm files
  are simply retained from the archive.
- No core `browser-lock.json`, browser-profile lock, Go module lock, or web npm
  lock changes: VS Code's web assets are already inside the editor archive.
- No Taskfleet/workmux crate licence regeneration. TextMate's bundled WASM and
  its notices are retained as upstream editor contents, not rebuilt using the
  product's Rust-tool pipeline.
- No hardcoded code-server version in `internal/host/release_closure_linux.go`
  to raise: that file's explicit Node/Pi/tool constraints belong to core.
- No carried Habitat source patch to port. `scripts/editor-runtime-build.py`
  normalizes executable aliases to the real target with bundled Node.
  `internal/daemon/editor-extension/` is a separately injected built-in
  extension, not an upstream source patch. The upstream cache-disable and
  remote-storage patches remain present. [R1–R4; U3]

Focused implementation evidence:

1. Run `python3 scripts/test-profile-runtime-build.py`, rebuild both target
   archives, then use `runtime-release manifest` and `verify` on the complete
   target release to prove closure, modes, licence membership and digests.
2. Exercise affected daemon and gateway editor tests using
   `scripts/test-focused.sh --area go --go-package ./internal/daemon` and the
   corresponding `./internal/gateway` invocation; include host release closure
   and platform tests. These cover product argument/relay/lifecycle boundaries,
   not upstream workbench behavior.
3. Run `scripts/test-focused.sh --area browser --spec workspace-editor.spec.ts`
   with `BROWSER_HOST_CODE_SERVER` set to the absolute normalized candidate
   launcher. In particular, do not accept skips of `@native-editor-tree` and
   `@native-editor-cache`: they exercise external filesystem changes and
   Markdown/webview freshness through the real relay. Check file-link opening,
   reload/reconnection, native terminal startup and idle shutdown as well.
4. Repeat native launcher/addon/workbench smoke on arm64 before claiming that
   architecture's native workflow qualification. Same-UID synthetic tests do
   not establish mapped-user isolation or installed-systemd behavior. [R3–R6]

## 3. Product features touched

- **Workspace VS Code editor:** `internal/daemon/editor_linux.go` owns the
  per-user process, private socket, built-in extension layout, idle arguments,
  relay and opening. `internal/daemon/editor_settings_linux.go` seeds native
  preferences. New PDF and syntax-rendering code runs in this editor only.
- **Isolated editor origin and reconnect/session handling:**
  `internal/gateway/editor_linux.go`, `internal/gateway/editor_bridge.js`,
  `web/src/app/editor.ts`, `web/src/app/WorkspaceEditor.tsx`.
- **Conversation file links / line selection:**
  `internal/daemon/editor-extension/extension.js` bridges native editor opening;
  its API compatibility must survive the Code update.
- **Installation/upgrade selection:** `internal/host/apply_generation_linux.go`
  publishes the selected profile's `bin/code-server` path; the profile builder
  and generic release verifier authenticate its contents.

This does not replace the lightweight browser editor, Habitat's tmux shell,
server browser, Pi model orchestration or Workers implementation. The VS Code
integrated terminal and extensions are nevertheless affected as bundled editor
features. [R2–R6]

## 4. Optional capabilities — separate from the bump

1. **PDF preview through editor file links.** The new bundled PDF extension
   offers search, outline, zoom and diff views. Propose a synthetic PDF-link
   journey through the existing file-opening extension and isolated webview;
   adjust routing only if that test demonstrates a gap. Do not replace the
   product's existing file-offer behavior as part of the pin update. [U9, U10; R4–R6]
2. **Editor branding.** `--app-icon` permits a matching favicon/PWA icon.
   Supporting a product-controlled icon means shipping a trusted image and
   passing its path in daemon arguments, with isolated-origin/cache checks.
   It is optional and unlikely to matter much for the current iframe UI. [U1, R4]
3. **Opt-in rendering performance.** VS Code 1.149 introduces experimental
   WASM TextMate highlighting and GPU rendering options. Benchmark representative
   large files inside Habitat's actual frame, verify browser support and
   accessibility, and respect existing native preferences before proposing a
   default change. [U10; R4, R5]

VS Code 1.147/1.148 also advertise agent scheduling, model routing, agent
sandbox profiles and remote worktree cleanup. These belong to VS Code's agent
surfaces, not Pi/Taskfleet. Do not claim that bumping the editor adds these to
Habitat; adopting another agent authority would require a separate architecture
proposal and provider/entitlement qualification. Persistent code-server login
cookies likewise do not replace Habitat's gateway session policy. [U2, U11, U12; R4]

## 5. Evidence, limits and recommendation

**Completed:** fetched release/diff/registry metadata; verified all four old/new
target tarball SHA-256s; compared packaged manifests and licence/notice files;
verified npm registry signatures; inspected provenance subjects; normalized both
candidate targets using the unmodified builder; ran the 16 profile-builder tests
(all passed); started the normalized amd64 candidate in a disposable synthetic
home with Habitat's flags and injected extension directory. Node and editor
version commands passed; `/healthz` returned HTTP 200 on a mode-0600 Unix socket.
This health check is not proof that the workbench activated the extension.

**Not completed:** independent Sigstore/GitHub attestation verification, complete
release-manifest verification, native arm64 execution, browser journeys,
mapped-user or installed upgrade acceptance. These limits do not identify a
required product change; the focused bump checks above must still pass before
shipping. The short release age is worth monitoring, but no observed regression,
licence change or withdrawal warrants holding this candidate. No pins, other
locks or product code were changed during research.

Report validation: `python3 scripts/validate-project-view.py` passed (15 pages);
`git diff --check` passed. Only this research report is committed.

## Sources

Upstream sources were retrieved on 2026-12-09. Archive observations are
reproducible from the exact digest-bound assets, not npm's separately packaged
source distribution.

- **U1:** release metadata and 4.149.1 notes:
  `https://api.github.com/repos/coder/code-server/releases`
  and `https://github.com/coder/code-server/releases/tag/v4.149.1`.
- **U2:** intermediate release:
  `https://github.com/coder/code-server/releases/tag/v4.149.0`.
- **U3:** complete code-server comparison, including package, Node, workflow,
  process/heartbeat/proxy and patch changes:
  `https://api.github.com/repos/coder/code-server/compare/v4.146.0...v4.149.1`.
- **U4:** standalone bundling/launcher:
  `https://github.com/coder/code-server/blob/v4.149.1/ci/build/build-release.sh`
  and `https://github.com/coder/code-server/blob/v4.149.1/ci/build/code-server.sh`.
- **U5:** standalone requirements:
  `https://github.com/coder/code-server/blob/v4.149.1/docs/install.md`.
- **U6:** npm package/version metadata: `https://registry.npmjs.org/code-server`.
- **U7:** registry signing keys: `https://registry.npmjs.org/-/npm/v1/keys`.
- **U8:** npm attestations:
  `https://registry.npmjs.org/-/npm/v1/attestations/code-server@4.149.1`.
- **U9:** actual release assets for versions 4.146.0 and 4.149.1, both targets:
  `https://github.com/coder/code-server/releases/download/v4.149.1/code-server-4.149.1-linux-amd64.tar.gz`
  and `https://github.com/coder/code-server/releases/download/v4.149.1/code-server-4.149.1-linux-arm64.tar.gz`;
  old equivalents replace both version segments with `4.146.0`.
- **U10:** Code 1.149 notes: `https://code.visualstudio.com/updates/v1_149`.
- **U11:** Code 1.147 notes: `https://code.visualstudio.com/updates/v1_147`.
- **U12:** Code 1.148 notes: `https://code.visualstudio.com/updates/v1_148`.

Repository sources at the assessed commit:

- **R1:** `runtime/profiles/editor/artifact-lock.json`,
  `runtime/core/artifact-lock.json`, `runtime/profiles/AGENTS.md`.
- **R2:** `scripts/build-profile-runtime.sh`, `scripts/editor-runtime-build.py`,
  `scripts/profile-runtime-build.py`, `internal/host/release_closure_linux.go`.
- **R3:** `docs/operations.md`, “Build and verify runtime archives”; `TESTING.md`.
- **R4:** `internal/daemon/editor_linux.go`, `internal/daemon/editor_linux_test.go`,
  `internal/daemon/editor_settings_linux.go`, `internal/daemon/editor-extension/`.
- **R5:** `internal/gateway/editor_linux.go`, `internal/gateway/editor_linux_test.go`,
  `internal/gateway/editor_bridge.js`, `web/src/app/editor.ts`,
  `web/src/app/WorkspaceEditor.tsx`, `internal/host/apply_generation_linux.go`.
- **R6:** `scripts/test-profile-runtime-build.py`, `web/tests/workspace-editor.spec.ts`.
