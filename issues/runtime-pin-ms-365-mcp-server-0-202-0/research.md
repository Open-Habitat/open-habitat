Verdict: safe-to-bump

# Microsoft 365 MCP 0.191.0 → 0.202.0

Assessed 2026-12-08 against product commit `b267c0b3d3eef6de53a6de8ed19499f42697a315`. This is a mechanical integrations-runtime update, including the version-bound scope patch and packaging assertion. No product authority, permission grant, registration arguments or tool allowlist needs changing. The candidate passed the existing native-auth fixture and actual-server catalog/write-adapter test in a disposable npm installation. This is not yet a two-architecture archive qualification.

## 1. Installability and upstream changes

### Compatibility

Both versions require Node `>=20`; integrations pins Node **22.23.5** for both Linux targets. The package remains ESM with the same executable entry point. Production and optional dependency specifications are identical. A scratch lock regeneration changed only the root dependency and `node_modules/@softeria/ms-365-mcp-server`: no transitive package additions, removals, versions, integrity values or licence declarations changed. In particular, MSAL remains the single root `@azure/msal-node` **7.2.3**, important because the native adapter uses its `AuthError` identity. [U1, U2; `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json}`, `scripts/test-integrations-runtime.py`]

The upstream comparison contains 20 commits and removes no endpoint tools. There is no announced mandatory CLI migration. It does contain observable default-result changes, which should not be mistaken for an entirely behavior-identical release:

- `read-mail-text` can now search/filter across folders, supports `orderby` and `skiptoken`, and returns an object containing `messages`, `more` and `@odata.nextLink` when another page exists, rather than always an array. Recipient lists now default to ten entries each, with `toMore`/`ccMore` indicating omitted entries; `maxRecipients` can raise the limit.
- Reply, reply-all and forward draft creation now return a compact default field selection, excluding the full body. Explicit `select` or a subsequent message read retrieves other fields.
- Path-placeholder substitution is corrected; Outlook attachment uploads must actually finish before success is reported. The optional draft-review MCP app now inventories attachments before sending.
- Strict unknown-parameter rejection, a default calendar time zone and account-specific scope ceilings are opt-in. The local-account/trusted-proxy startup fix also treats an empty OAuth-token environment value as absent. [U3, U4, U5]

These changes do **not** require a product decoder migration: the enabled mail tools are presented with upstream schemas/descriptions, and their native MCP results are relayed to the agent rather than decoded as a fixed mail-result structure. Existing permission gates act on tool identity and arguments. The real-server product test passed without changing the registered tools or their area assignments. Keep the new CLI options off during this bump. [Product: `internal/msmcp/{mux_linux.go,areas.go}`, `internal/daemon/integrations/microsoft_linux.go`, `internal/daemon/pi-device-test/microsoft-permission.mjs`; evidence below]

### Licence and supply chain

The package's MIT `LICENSE` is byte-identical between tarballs. No new bundled dependency graph is introduced: the regenerated production lock has the same 190 dependency entries, with declared licences MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, Python-2.0, 0BSD and the existing MIT/WTFPL and BSD/MIT/Apache alternatives. This is a comparison of shipped declarations and retained licence inputs, not a new legal approval of each dependency. [U1, U2; scratch comparison against the checked-in integrations lock]

Both versions identify the same upstream repository and GitHub Actions trusted-publisher configuration. Their version records carry the same maintainer list; no maintainer/repository change was observed in those records (registry metadata is not a historical ownership audit). Neither version defines preinstall/install/postinstall scripts. The unchanged optional `keytar` is the lock's only `hasInstallScript` package; the builder continues using `npm ci --ignore-scripts`. [U1, U2; `scripts/build-profile-runtime.sh`]

The candidate is not deprecated and was registry `latest` when fetched. Publication is **2026-12-08 20:31:12.380 UTC**; it was less than five minutes old during this assessment, so there is essentially no field-soak evidence. The baseline was published **2026-11-23 21:30:19.669 UTC**. Recheck dist-tags/deprecation immediately before scheduling if this report is no longer fresh. No arbitrary waiting period is proposed. [U1]

Both tarballs' downloaded SHA-512 values matched registry integrity. Registry signatures and SLSA provenance are present for both. On the candidate scratch installation, `npm audit signatures` succeeded: **190 packages with verified registry signatures; 17 with verified attestations**. The candidate's decoded provenance binds the tarball digest to upstream commit `5ffaf2ed136f5179b7f96f8660e1ab28cdc82eca`, `.github/workflows/release.yml`, `refs/heads/main`, on the GitHub-hosted Actions builder. Signatures establish origin/integrity, not absence of vulnerabilities; this was not a vulnerability audit. [U1, U2, U6]

### Both archive targets

The package itself ships JavaScript/JSON/HTML and source, not a new native executable or target-specific download. Exact upstream tarball measurements:

| Measure | 0.191.0 | 0.202.0 | Delta |
| --- | ---: | ---: | ---: |
| Compressed tarball bytes | 434,795 | 447,586 | +12,791 |
| Registry unpacked bytes | 2,318,698 | 2,394,915 | +76,217 |
| Files | 108 | 110 | +2 |

The added modules are `dist/lib/account-allowed-scopes.js` and `dist/lib/default-timezone.js`. The same npm bytes apply to linux-amd64 and linux-arm64. Existing optional keytar remains in the platform-applicable closure, but its native install/download script is not run and Habitat disables keytar in Microsoft child environments. There is no new compilation or per-target binary requirement from this update. Node and the profile's other native tools retain their existing target-specific pins. Final compressed integrations archive sizes cannot be inferred exactly from npm tarball sizes and were not measured here. Build both profiles natively before release. [U1, U2; `scripts/{build-profile-runtime.sh,integrations-runtime-build.py}`, `internal/daemon/integrations/microsoft_linux.go`]

## 2. Mechanical bump and focused qualification

Required source edits for the subsequent bump:

1. Raise `runtime/profiles/integrations/package.json` and regenerate its `package-lock.json` with `npm install --package-lock-only --ignore-scripts`. Preserve the existing transitive lock; the scratch experiment proves that only the root and server entries need change.
2. Raise `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`'s version. **Carry all 16 scope rewrites unchanged.** Every `from` anchor still exactly matches candidate `dist/endpoints.json`; executing `patch_ms365_scopes` with only the in-memory version raised succeeded. The existing version guard deliberately rejects the new tarball until this record is updated. This is endpoint metadata patching, not a new authentication implementation.
3. Raise the exact server-version assertion in `scripts/test-integrations-runtime.py`. Update the human-facing bundled-version mention in `docs/operations.md`.

No change is required to `artifact-lock.json`'s Node/native-artifact SHA-256 pins, Rust Cargo/crate licence records, Go-tool notices, core npm lock, browser lock or `CoreAgentTools` version constants. This server is checked through its npm lock/closure, not a separate hard-coded host server-version constant. The unchanged native adapter imports still work. [Product: `scripts/integrations-runtime-build.py`, `scripts/test-integrations-runtime.py`, `internal/host/release_closure_linux.go`, runtime locks]

Regenerate **both integrations archives**, not just the input lock. The builder regenerates npm component membership, retained licences, file digests, component digests and archive SHA-256 in `artifact.json`; the release-manifest writer must consume those new descriptors and publish a fresh `release.json` digest. The checked-in `NOTICE` and other tools' notices do not need a licence-content rewrite. Do not copy old integrations descriptors or hashes. Core may be reused only through the normal unchanged-input closure validation. [Product: `scripts/integrations-runtime-build.py`, `docs/operations.md`, “Build and verify runtime archives”; `TESTING.md`]

Focused checks for the bump:

- `python3 scripts/test-profile-runtime-build.py` for exact scope-patch and target-selection invariants.
- On each target's native builder, `scripts/build-profile-runtime.sh --target linux-amd64|linux-arm64 integrations NEW_OUTPUT` (choose one target per invocation), then `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` for the sealed npm/Node closure, licences, wrappers and versions.
- Run the disposable runtime's native-auth fixture as described in `TESTING.md`, and `TestMicrosoftMCPToolsPinnedServer` with `OH_TEST_MICROSOFT_RUNTIME` pointing at it. Include `TestMicrosoftSingleGrantNativeRuntime` with pinned rclone for the union-grant/cache refresh path.
- Run affected integration and `internal/msmcp` tests through the focused Go runner; verify the assembled manifest with the current `runtime-release` verifier. Release closure tests cover npm/file/licence agreement; native target runs establish executable compatibility, which an amd64 scratch install cannot prove for arm64.

### Evidence actually obtained

All runnable experiments used disposable scratch, synthetic identities and no provider credentials. Repository pins and locks were not modified. Report validation: `python3 scripts/validate-project-view.py` and `git diff --check` passed.

- Candidate lock regeneration: **pass**, exactly two changed package records (root and server).
- `npm ci --ignore-scripts --no-audit --no-fund`: **pass**.
- Both tarball integrity comparisons and candidate signature/attestation audit: **pass**.
- Candidate's 16 scope-patch anchors and actual patch function: **pass**.
- `node --test microsoft-native.test.mjs` using candidate modules and copied product adapter/fixture: **pass**, including refresh/rotation, refusal, guest identity and second-account refusal. Initial scratch invocations lacked copied fixture/CLI files; after supplying those unchanged files, the complete test passed.
- `OH_TEST_MICROSOFT_RUNTIME=SCRATCH_INSTALL go test ./internal/daemon/integrations -run '^TestMicrosoftMCPToolsPinnedServer$' -count=1`: **pass**, 15.508 seconds. This exercised the actual candidate, the carried scope patch, file-write adapters, allowed-scope catalog/refusals, unchanged Outlook preset surface and area placement.

These two runtime checks used the available **Node 22.23.2**, not the packaged 22.23.5, and a scratch npm tree with launcher wrappers, not a sealed archive. Native arm64, final archive sizes/closure, rclone single-grant qualification and live Microsoft consent were **not run**. They are not claimed as passed.

## 3. Product features reached

- **Microsoft connection, reconnect and shared Outlook/files grant:** `runtime/profiles/integrations/microsoft-native{,-cli}.mjs` imports the upstream AuthManager/cache implementation; `internal/daemon/integrations/{microsoft_linux.go,microsoft_server_linux.go,microsoft_tenant_linux.go}` creates registrations, environment and account-bound processes.
- **Mail/drafts, calendar, contacts and mailbox administration:** the explicit Outlook allowlist in `microsoft_linux.go`, area routing in `internal/msmcp/areas.go`, and MCP transport in `internal/msmcp/mux_linux.go`. Mail compact-result and pagination changes reach agents here.
- **OneDrive/SharePoint read/write and Teams reads/sends:** the same explicit file/Teams tool lists, the carried endpoint scope patch and upstream Graph dispatch. Path and upload-completion fixes affect existing calls. File syncing through rclone is not replaced.
- **Browser approval for sends/deletes/sharing:** `internal/daemon/pi-device-test/microsoft-permission.mjs` and `internal/msmcp`'s guarded-call boundary remain product-owned. An upstream MCP app is not a substitute for these controls.
- **Runtime packaging/installation:** `scripts/{build-profile-runtime.sh,integrations-runtime-build.py}` and `internal/host/{integrations_linux.go,release_closure_linux.go}` carry and verify the npm closure.

## 4. Optional capabilities — separate from the bump

| Upstream capability | What Habitat would need |
| --- | --- |
| Document libraries as lists: `get-drive-list`, list columns/items, drive-item list metadata, SharePoint site/list content types and site columns | Deliberate additions to `microsoftFileTools`, Microsoft area classification, scope/permission review and catalog tests. These new `work` tools are not enabled automatically. |
| `list-shared-calendars`, `get-shared-specific-calendar-view` | A shared-calendar product decision, explicit allowlist/area entries and consent coverage for `Calendars.Read.Shared`; test tenant/account and read-level behavior. Not an incidental expansion of ordinary calendar access. |
| `search-files` Graph `fields` selection | First decide whether to expose this upstream utility; it is not the product's currently enabled `search-query` tool. Add it explicitly with scope and area tests if useful. |
| Strict parameters | Opt in at registration only after testing existing agent calls and user-vs-shared-tool errors; otherwise current permissive behavior remains. |
| Default calendar time zone | Choose whose setting supplies it and validate it, then wire the option/environment with explicit-versus-default tests. Do not silently use the build host's zone. |
| Per-account scope ceilings | No need for the current account-bound server design. Any multi-account process proposal needs an authority/isolation decision first, not just another CLI flag. |
| Upstream interactive draft app | A separate MCP Apps rendering and security/approval integration; no browser UI is added by shipping the package. |

The new options on already-enabled `read-mail-text` and draft tools are available through upstream schemas without bespoke UI work. If product guidance is expanded, explain pagination and truncated recipient lists rather than claiming the default response contains every recipient or the full draft body. [U3–U5; product allowlists and area routing above]

## Sources

Registry metadata, release notes, comparison and tarballs were fetched directly with bounded network calls on 2026-12-08; the web reader could not open the npm/compare pages, so the registry and GitHub APIs supplied the evidence.

- **U1:** npm complete package/version/time metadata: `https://registry.npmjs.org/@softeria%2fms-365-mcp-server`.
- **U2:** published tarballs: `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz` and `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.202.0.tgz`. Compared manifests, LICENSE, complete file lists, `dist/auth.js`, `dist/graph-tools.js`, `dist/endpoints.json` and supporting modules.
- **U3:** complete commit/file comparison: `https://api.github.com/repos/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.202.0`.
- **U4:** upstream release notes: `https://api.github.com/repos/Softeria/ms-365-mcp-server/releases?per_page=15` (v0.193.0 through v0.202.0); earlier changes also covered by U3.
- **U5:** versioned source: `https://github.com/Softeria/ms-365-mcp-server/tree/v0.202.0`; specifically Graph tool dispatch, mail-text processing, endpoint metadata, auth, CLI and attachment upload. Published implementations were examined from U2, not inferred solely from release titles.
- **U6:** candidate attestations: `https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.202.0`.
