Verdict: safe-to-bump

# Microsoft 365 MCP server 0.191.0 → 0.201.0

Assessed on 2026-12-07 against product commit
`da9c41ebc9c159f53eb9e8fa41109ed954981810`. This is a mechanical runtime update,
including the version guard on the existing scope patch and the runtime smoke
test's version assertion. Do not enable additional tools or server options in
the bump. Upstream changes some tool results, but the product relays those
results and discovers their schemas rather than decoding the old shapes; no
product contract adaptation was found. This is eligibility to perform and
qualify the bump, **not** evidence that either release archive has been built.

## 1. Installability and supply chain

### Identity, requirements and release age

The npm registry reported `latest: 0.201.0`, no deprecation, and publication at
**2026-12-07 08:48:26.405 UTC**. The first assessment was roughly half an hour
later: this is a same-day release with little soak time, not an aged release.
The baseline was published on 2026-11-23. Both versions declare Node `>=20`,
MIT, and the same Softeria GitHub repository. Version-level maintainer lists and
publisher metadata compare equal. Candidate `gitHead` is
`74f3a488fb9dfa7977c88a5d61b2b8059256da4e`; baseline is
`7af5a157e3dee57d21850b56bfbb334b08c0f950`. The integrations artifact lock pins
Node **22.23.5** for both targets, satisfying the requirement. [U1, U2, P1]

Both npm tarballs were downloaded and their SHA-512 SRI values checked against
registry metadata. The candidate integrity is:

```text
sha512-/jfoq2HszY1WjRx16HIv0VyJD71OH0kaa30Y7d916DO9XOMy8brkt+sIIqcggMJaELV95aZuHrWoIMy3i2Umsw==
```

Both versions carry registry signatures using the same key ID. The candidate
also carries npm publish and SLSA v1 provenance attestations. Its provenance
subject digest matches the downloaded tarball; the declared source commit
matches `gitHead`, with GitHub-hosted Actions and
`.github/workflows/release.yml` on the upstream repository's main branch.
`npm audit signatures` on the disposable candidate installation succeeded:
**190 packages with verified registry signatures; 17 with verified
attestations**. This verifies publication evidence, not the absence of bugs or
malicious source. [U1, U3]

### Dependencies, licences and architecture

The direct and optional dependency specifications are identical. There are no
new lifecycle install scripts in the server and no declared bundled
`node_modules` dependencies. A candidate lock regenerated from the product's
existing lock changed exactly two package records: the root dependency pin and
`node_modules/@softeria/ms-365-mcp-server`. No transitive version, integrity,
licence or package membership changed. Both published server LICENSE files are
byte-identical MIT. The retained 190-package closure includes MIT, ISC,
Apache-2.0, BSD-2-Clause, BSD-3-Clause, Python-2.0, 0BSD and the existing SPDX
alternatives `(MIT OR WTFPL)` and `(BSD-2-Clause OR MIT OR Apache-2.0)`; it is not
a uniformly MIT bundle. Upstream's development-tool security updates are not
new product production dependencies. [U1, U2, U4, P1]

The existing optional `keytar` is the closure's install-script/native-build
case. It is not newly introduced: the builder uses `npm ci --ignore-scripts`,
and the Microsoft launcher explicitly sets `MS365_MCP_USE_KEYTAR=false` and
uses encrypted file storage. Do not turn scripts on or infer a working OS
keyring from successful installation. Optional Azure identity/Key Vault
packages are unchanged. No new CPU/OS-specific dependency or per-target
server download is introduced. [P1, P2, P3]

| Published server artifact | 0.191.0 | 0.201.0 | Difference |
| --- | ---: | ---: | ---: |
| Compressed tarball bytes, measured | 434,795 | 447,269 | +12,474 |
| Registry unpacked bytes | 2,318,698 | 2,393,841 | +75,143 |
| Registry file count | 108 | 110 | +2 |

These are package sizes, **not** integrations archive sizes. Both
`linux-amd64` and `linux-arm64` receive this same JavaScript package and
unchanged dependency graph; their existing Node/native-tool downloads remain
separate and unchanged. Actual compressed archive size and native execution
on each architecture still require that target's native builder. No arm64 or
sealed-archive build was performed in this research. [U1, P1, P2]

### Behaviour changes, including changes to existing calls

The upstream comparison contains 19 commits. Its release notes have no
explicit breaking-change declaration, but the following are observable:

- **Mail text:** all-folder `search`/`filter` without `folderId` is newly
  accepted; `orderby` and `skiptoken` are added. A paginated result is now
  `{ messages, more: true, '@odata.nextLink' }`, while a complete result remains
  an array. To/cc lists now default to ten addresses each, with `toMore` and
  `ccMore` counts; `maxRecipients` accepts 0–500. The tool description explains
  continuation and retrieving full recipients with `get-mail-message`.
- **Reply/forward drafts:** six own/shared draft-result tools now default to
  a compact selection rather than the whole quoted thread. The selection
  retains identity, recipients, `bodyPreview`, draft state and change key,
  but not full `body`. Explicit `select` is added to draft creation and message
  update tools. Blank/comma-only selections are omitted; malformed nonblank
  selections still reach Graph for rejection.
- **Files:** optional `If-Match` is available for upload-file-content,
  create-upload-session and move-rename-onedrive-item. Existing calls without
  the header keep their previous behaviour. Numbered/prefix-overlapping path
  parameters are substituted correctly, and the fallback no longer mistakes
  a parameter-name prefix for a full placeholder.
- **Attachments:** Outlook upload completion must be confirmed before success;
  the upstream mail app rereads draft attachments before sending. This is a
  correction to success reporting/review, not an added product send authority.
- **Opt-in settings:** strict parameter validation, server-default calendar
  timezone and per-account scope ceilings are added. The product passes none
  of these options. Without a timezone setting the default remains UTC;
  without account ceilings the existing scope selection remains. Empty
  `MS365_MCP_OAUTH_TOKEN` now means unset, and trusted-proxy startup respects
  local identity pinning.
- New SharePoint list reads constrain query options and add the nonindexed
  query preference; tool descriptions clarify own versus shared mail/calendar
  and calendar-view offsets. Code-generation inputs are now pinned. [U2, U4]

The mail result changes reach agents, but do not require a Go/browser parser
migration: `internal/msmcp/mux_linux.go` routes raw JSON responses, and the
server supplies the tool schema and description. The product skill already
says tool descriptions carry syntax. None of the nine newly named endpoints
is silently enabled by the exact-name product allowlist. The candidate's
mail/calendar/contacts preset names, minus the product's existing exclusions,
still match `microsoftOutlookTools`. [P3, P4]

## 2. What the bump must change and prove

### Checked-in and generated inputs

1. Raise the dependency in
   `runtime/profiles/integrations/package.json`; regenerate its
   `package-lock.json` with `--package-lock-only --ignore-scripts` from the
   existing lock. Review that only the root/server records change, as in this
   experiment; a later resolver producing extra changes needs a new review.
2. Raise `version` in
   `runtime/profiles/integrations/ms-365-mcp-server-scopes.json` to `0.201.0`.
   Calling the production `patch_ms365_scopes` against the candidate tarball
   with only this version changed succeeded: every reviewed `from` condition
   still matches. Keep the patch; upstream has not removed its need. Leaving
   the old version makes the builder fail closed.
3. Update the exact `0.191.0` assertion in
   `scripts/test-integrations-runtime.py`. No server-version constant was
   found in the host release verifier; npm closure acceptance compares the
   installed records with the included lock. `CoreAgentTools` concerns other
   binaries, not this server.
4. Rebuild integrations for **each** native target. The build regenerates file
   SHA-256s, component membership and retained npm licence records, plus
   `artifact.json` and the archive digest. Generate a fresh matching release
   manifest and its digest. Preserve package licences and existing notices.
5. Do **not** rewrite `runtime/profiles/integrations/artifact-lock.json`
   download SHA-256s: those identify unchanged Node and native binaries, not
   this npm tarball. No Rust tool/crate licence lock, native-tool third-party
   notice, core/browser lock, web lock, Pi fixture lock or Ubuntu requirement
   needs regeneration for this isolated change. Generated archive records do
   change because package bytes and the included npm lock change. [P1, P2, P5]

### Evidence obtained here

All candidate experiments used disposable files outside the repository; the
only repository change is this report.

- Downloaded both npm artifacts; verified their SRI and equal LICENSE bytes;
  examined registry identity, release notes, source comparison and provenance.
- Candidate `npm install --package-lock-only --ignore-scripts --no-audit
  --no-fund`, then `npm ci --ignore-scripts --no-audit --no-fund`: passed.
  Transitive lock records remained identical. `npm audit signatures`: passed
  as above.
- Ran the repository's `microsoft-native.test.mjs` against the candidate and
  unchanged adapter: passed native import/reload, token rotation/refusal,
  reconnect, CLI wire, guest identity and second-account refusal assertions.
  An initial scratch run lacked `synthetic-entra.mjs`; after copying that
  required fixture it passed. This was a fixture setup error, not an upstream
  failure.
- Applied the production scope patch with a version-only adjustment: passed.
  Ran `testdata/microsoft-file-writes.mjs` against the patched candidate and
  the product's exact allowlist: all synthetic request checks passed.
- Compared `--list-permissions` between patched baseline and candidate for
  read-only Outlook/files, read-write Outlook/files, chat-read/send and
  channel-read/send grants: identical results in all four cases. Compared
  generated Outlook preset names against the product list/exclusions: no
  added or missing names.
- `python3 scripts/test-profile-runtime-build.py`: passed.
  `python3 scripts/validate-project-view.py` and `git diff --check`: passed.

JavaScript experiments used Node **22.23.2**, not the archive's 22.23.5. They
are compatibility evidence, not locked-interpreter or two-architecture release
qualification. No real Microsoft account, live Graph request, mapped-UID
isolation test, complete Go suite or browser journey was used.

### Focused checks required when implementing

Run the profile-builder tests again after edits. On each native target run
`scripts/build-profile-runtime.sh --target <linux-amd64-or-linux-arm64>
integrations <fresh-absolute-output>` and
`python3 scripts/test-integrations-runtime.py <build-output>
<matching-core-payload/runtime>`. The latter reads the sealed archive and
requires a matching core runtime for its Pi wrapper checks, not just an
unpacked integrations payload. Validate the complete release with `cmd/runtime-release` as described
in `docs/operations.md`, rather than treating an npm install as archive proof.
Run the affected host closure tests and integrations/MS MCP package tests via
`scripts/test-focused.sh --area go`, including callers in `internal/msmcp`.
Set `OH_TEST_MICROSOFT_RUNTIME` to the built payload's `runtime` directory so
`TestMicrosoftMCPToolsPinnedServer` actually exercises catalogue, scope,
write-adapter and refusal behaviour rather than skipping. For
`TestMicrosoftSingleGrantNativeRuntime`, also supply `OH_TEST_RCLONE` from the
built runtime. Retain the native adapter test and Microsoft permission-hook
checks; neither the bump nor new upstream defaults should bypass confirmation
or widen a grant. Whole browser/full-gate validation belongs to integrated
release qualification, not this report. [P5, P6]

## 3. Product features and code paths

- **Microsoft connection, tenant/grant discovery, reconnect and refresh:**
  `internal/daemon/integrations/microsoft_linux.go`,
  `microsoft_tenant_linux.go`, `microsoft_server_linux.go` and
  `runtime/profiles/integrations/microsoft-native{,-cli}.mjs`. The adapter
  imports upstream `AuthManager`, `resolveAuthScopes` and token-cache APIs
  directly, which is why the native compatibility check matters.
- **Agent mail/calendar/contacts/files/admin/Teams tools:** exact allowlists
  and skill generation in `microsoft_linux.go`; per-account bindings in
  `microsoft_server_linux.go`; namespace membership in
  `internal/msmcp/areas.go`; process multiplexing and raw response forwarding
  in `internal/msmcp/{client,mux,relay}_linux.go`.
- **Human confirmation for destructive/sharing/sending operations:**
  `internal/daemon/microsoft-permission.mjs` and its embedding in
  `microsoft_permission_linux.go`. Existing tool names and authorization
  boundaries stay intact; new upstream tools do not gain product permission
  merely by appearing upstream.
- **Runtime installation and release closure:**
  `scripts/{build-profile-runtime.sh,integrations-runtime-build.py}`,
  `internal/host/integrations_linux.go` and
  `internal/host/release_closure_linux.go`. [P2–P6]

## 4. New capabilities — separate proposals, not bump scope

| Capability | Product work if selected |
| --- | --- |
| All-folder mail triage, paging and recipient limits | Already available through the enabled `read-mail-text` after the bump. A separate quality task could strengthen synthetic result/continuation checks and agent guidance so counts/truncated lists are never described as complete. No new grant is needed for these parameters. |
| ETag-conditional file writes | The three existing enabled tools expose optional If-Match. Teach read/modify/write flows to retain the ETag and handle 412 as a conflict, with a stale-write fixture; do not make silent overwrite/retry the product policy. |
| Shared non-default calendars | Upstream adds `list-shared-calendars` and `get-shared-specific-calendar-view`. Review the delegated shared-calendar grant and tenant consent, add approved names to the product allowlist and calendar namespace, and extend scope/refusal/skill coverage. These are currently outside the approved surface. |
| SharePoint document-library metadata | Seven new reads cover drive-backed lists, columns/items, a file's list item, site columns and site/list content types. Review scopes and query limitations, extend the scope patch if justified, place selected tools in the files namespace and test grant boundaries. Do not simply enable the entire upstream work preset. |
| Default calendar timezone | Add an explicit per-account/user setting and validated server binding only if wanted; test offsets and per-call override. Do not infer a timezone or change UTC silently during the bump. |
| Strict tool parameters | Evaluate `--strict-params` against actual agent calls and body-field rescue before enabling; it deliberately turns formerly tolerated unknown parameters into errors. |
| Per-account scope ceilings | No immediate need: the product already isolates each account's cache/process and passes its grant ceiling. Keep this option off; using upstream multi-account aggregation would be a separate identity/authority design, not a dependency update. |

Sources: upstream additions [U2, U4]; current product allowlists, bindings and
namespaces [P3, P4]. No proposal above was implemented or filed as new work.

## Sources

Upstream sources were fetched directly; versioned sources take precedence over
upstream main or an unversioned README.

- **U1 — npm metadata:**
  <https://registry.npmjs.org/@softeria%2fms-365-mcp-server>
  (version records, publication times, integrity, repository, maintainers,
  scripts, dependency ranges, signatures and distribution sizes).
- **U2 — complete baseline/candidate comparison:**
  <https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.201.0>;
  release notes at
  <https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.201.0>
  and the intervening tagged releases returned by
  <https://api.github.com/repos/Softeria/ms-365-mcp-server/releases?per_page=30>.
- **U3 — candidate attestations and registry keys:**
  <https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.201.0>;
  <https://registry.npmjs.org/-/npm/v1/keys>.
- **U4 — shipped bytes and pinned source:**
  <https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz>;
  <https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.201.0.tgz>;
  <https://github.com/Softeria/ms-365-mcp-server/tree/74f3a488fb9dfa7977c88a5d61b2b8059256da4e/src>
  (`auth.ts`, `graph-tools.ts`, `endpoints.json`, `lib/mail-text.ts`, CLI and
  startup-pinning changes), plus the comparison's package-lock diff.
- **P1 — checked-in runtime inputs:**
  `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json,ms-365-mcp-server-scopes.json}`.
- **P2 — builder and patch implementation:**
  `scripts/build-profile-runtime.sh`, `scripts/integrations-runtime-build.py`,
  `scripts/test-profile-runtime-build.py`.
- **P3 — Microsoft integration and native adapter:**
  `internal/daemon/integrations/microsoft{,_server,_tenant}_linux.go`,
  `runtime/profiles/integrations/microsoft-native.mjs` and its test/CLI.
- **P4 — MCP routing and confirmation:** `internal/msmcp/areas.go`,
  `internal/msmcp/{client,mux,relay}_linux.go`,
  `internal/daemon/microsoft-permission.mjs`.
- **P5 — release evidence requirements:** `TESTING.md`,
  `docs/operations.md` (Build and verify runtime archives),
  `scripts/test-integrations-runtime.py`,
  `internal/host/release_closure_linux.go` and its tests.
- **P6 — focused Microsoft fixtures:**
  `internal/daemon/integrations/microsoft_search_linux_test.go`,
  `microsoft_native_linux_test.go`, `testdata/microsoft-file-writes.mjs`,
  `internal/daemon/pi-device-test/microsoft-permission.test.mjs`.
