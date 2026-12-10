Verdict: safe-to-bump

# Microsoft 365 MCP runtime: 0.191.0 → 0.203.2

Checked 2026-12-10, approximately 17:20 UTC, against product commit
`39c12d45ece38451449890e76c74cd75f217d23c`. This is a recommendation for a
mechanical update, not qualification of a built release. Retarget the carried
scope patch and the packaging test's version assertion as well as the npm pin
and lock. No product authority, authentication format, enabled-tool list or
browser contract needs to change. New tools and opt-in settings are separate
proposals, not part of this bump.

## 1. Installability and upstream changes

### Runtime and compatibility

Both published manifests require Node `>=20`; integrations pins **22.23.5** for
both targets. Both packages retain the same runtime and optional dependency
ranges, repository, bin entry (`dist/index.js`) and MIT declaration. The
published LICENSE files are byte-identical. Neither manifest has a preinstall,
install or postinstall script, nor bundled npm dependencies. The GitHub range
contains 24 commits; no release note in the inspected range declares a breaking
release. This does not imply identical tool results. [U1–U4; P1]

Relevant behavior changes in that range:

- Path placeholder substitution no longer confuses prefixes or consumes an
  unrelated parameter. The final two patches correct query-option handling;
  **0.203.2 sends options under their specification names**, rather than blindly
  adding `$`. Unsupported-query errors now describe the supported options.
- Outlook attachment uploads must actually complete before reporting success.
  The upstream mail-draft app inventories attachments before sending.
- Reply/reply-all/forward draft creation defaults to compact selected fields,
  rather than returning the entire quoted thread; callers can request `select`.
- `read-mail-text` gains all-folder search/filter, ordering and continuation.
  A continued result can be an object with `messages`, `more` and
  `@odata.nextLink`, not just the previous array. Recipient lists now default to
  ten per To/Cc list, with `toMore`/`ccMore`; `maxRecipients` permits adjustment.
- Strict unknown-parameter rejection, a default calendar time zone and
  per-account scope ceilings are **opt-in**. Empty `MS365_MCP_OAUTH_TOKEN` now
  counts as unset. Trusted-proxy startup honors local account configuration.
  Habitat does not enable trusted-proxy mode. [U3–U5; P2]

The changed mail results are agent-facing, schema-described MCP content; the
inspected product paths do not parse them as a fixed array or require a draft
body in the creation result. Habitat directs agents to tool descriptions and
routes results through its MCP relay. Therefore these changes do not require a
product parser migration. Preserve that distinction: arbitrary external scripts
written against the old result shape are not covered by this assessment.
The adapter's direct imports of `AuthManager`, `resolveAuthScopes` and cache
storage remain available, and the synthetic native-adapter tests passed. [P2–P4;
validation below]

### Supply chain and licences

The registry still reports `latest: 0.203.2`; neither inspected version is marked
deprecated. Publication was **2026-12-10 09:22:13.748 UTC**, approximately eight
hours before inspection; 0.191.0 was published November 23. This is a very young
release, not a long-observed stable deployment. There was no superseding release
at inspection. Maintainer lists and repository metadata match between the two
version records; this is metadata continuity, not an audit of account control.
Both downloaded tarballs matched their registry SHA-512 integrity values. [U1]

Both version records carry registry signatures and SLSA v1 provenance. Every
listed signature for both versions verified against npm's published registry
key. In a disposable candidate install, `npm audit signatures` exited zero:
**190 packages with verified registry signatures; 17 with verified
attestations**. This does not mean all 190 have provenance. The candidate's
attestation subject matches its downloaded tarball digest; its workflow is
`.github/workflows/release.yml` in the same upstream repository, on `main`, at
`b21ffd3cd4b9f7cb4e1585b238c423ef7e8028a7`, matching registry `gitHead` and the
comparison endpoint. The build workflow also changes to a read-only token in
this range. Signatures establish origin/integrity, not absence of defects or
malicious upstream code. [U1, U3, U6, U7]

Regenerating a **copy of Habitat's existing lock**, with only the requested pin
changed, changed exactly the root dependency specification and the server's
package record: **no added/removed packages or transitive version changes**.
The 190-package installation retains the same licence declarations: MIT, ISC,
Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, Python-2.0,
`(MIT OR WTFPL)` and `(BSD-2-Clause OR MIT OR Apache-2.0)`. Upstream's new pinned
`openapi-zod-client` and Vitest updates are development dependencies, not new
shipped dependencies in this runtime. There is no newly introduced licence
obligation identified by this delta; the builder must still inventory the
actual shipped licence files. [U2–U4; P1, P5; scratch lock comparison]

### linux-amd64 and linux-arm64

| Published server package | 0.191.0 | 0.203.2 |
| --- | ---: | ---: |
| Compressed tarball bytes, measured | 434,795 | 448,641 |
| Registry unpacked bytes | 2,318,698 | 2,399,654 |
| Registry file count | 108 | 110 |

The same JavaScript tarball serves both targets: +13,846 compressed bytes and
+80,956 unpacked bytes. It contains no `.node` binary. These are **package**
sizes, not measured archive size increases; archive compression and sealing
must be measured when rebuilt. There is no new per-target download or native
module in this delta. [U1, U2]

The unchanged closure includes optional `keytar@7.9.0`, whose install script
normally performs native prebuild/install work, plus optional Azure identity and
Key Vault packages. Habitat uses `npm ci --ignore-scripts` without omitting
optional packages: keytar's files remain inventoried but its native installer
does not run. The Microsoft integration disables keytar in its configured
runtime environment. The copied lock has no OS/CPU-restricted package records;
Node and other integrations binaries remain target-specific through the
existing artifact lock. Both target builds still require their native Linux
builder. Neither target archive was built in this research run. [P1, P2, P5]

## 2. Required bump work and proof

### Files and generated records

1. Raise `runtime/profiles/integrations/package.json` to `0.203.2`; regenerate
   its `package-lock.json` with `--package-lock-only --ignore-scripts` from the
   existing lock. Review that only the two expected records change, including
   the candidate integrity:
   `sha512-Y+L0k3/6RYuQVMQZtL5olcUn87hfQtu8VJaBNIuXwSrELL10Gc1VEkmy2ivcmTlAIvbED96RgKYl4fs79OAbDg==`.
2. Retarget `runtime/profiles/integrations/ms-365-mcp-server-scopes.json` from
   `0.191.0` to `0.203.2`. **Do not remove the patch.** All 16 exact upstream
   `from` records still match the candidate. The existing builder correctly
   refuses a candidate with the old version field; changing only that field in
   scratch made the actual patch function succeed. The file/search/chat scope
   corrections remain necessary for Habitat's consented grants. [P5]
3. Update the explicit package-version assertion in
   `scripts/test-integrations-runtime.py`. There is no separate Microsoft MCP
   version constant in `internal/host/release_closure_linux.go`; npm closure
   verification reads the lock. Do not change unrelated `CoreAgentTools` pins.
4. Rebuild integrations for **both** targets. The builder regenerates component
   and file digests, licence-file ownership, archive `artifact.json` and archive
   SHA-256; the manifest writer regenerates `release.json` and its digest.
   Do not reuse the previous integrations archive. [P5, P6]

No change is required to integrations `artifact-lock.json` or its Node/native
artifact SHA-256s: this npm package is pinned by npm integrity, not a new entry
there. No Rust crate inventory, Go-tool notice file, core/browser lock,
Playwright lock, browser package lock, generated wire contract or native-adapter
NOTICE needs regeneration for this isolated change. Package licence/component
records **inside the rebuilt archive** do need regeneration. The same core can
be reused only where the release preparation/cache policy permits unchanged
core inputs; it is not permission to reuse integrations. [P1, P5, P6]

### Focused acceptance for the bump

- `python3 scripts/test-profile-runtime-build.py`: target-lock rules and exact
  scope-patch positive/negative cases.
- Build with `scripts/build-profile-runtime.sh --target linux-amd64 integrations
  NEW_ABSOLUTE_OUTPUT_DIRECTORY` and separately `linux-arm64` on native builders; then run
  `scripts/test-integrations-runtime.py OUTPUT CORE_RUNTIME` on each target.
  This proves sealed files, package identities, notices, wrappers and interpreter.
- Run the copied `microsoft-native.test.mjs` fixture using each built runtime's
  own `bin/node`, not the ambient interpreter.
- With `OH_TEST_MICROSOFT_RUNTIME` naming the disposable built runtime and
  `OH_TEST_RCLONE` its pinned rclone, run the focused integration Go tests,
  particularly `TestMicrosoftMCPToolsPinnedServer` and
  `TestMicrosoftSingleGrantNativeRuntime`. The former exercises live MCP
  discovery/dispatch, scope ceilings, presets and area placement; the latter
  tests import/refresh across the adapter, MCP store and rclone.
- Exercise `./internal/msmcp`, the affected daemon Microsoft tests and the
  permission-hook tests under `internal/daemon/pi-device-test/`; verify the
  release with `cmd/runtime-release` and the relevant host closure tests.
  Use the focused runner described in `TESTING.md`; do not infer coverage from
  opt-in tests that skipped. [P3, P4, P6]

These are synthetic/runtime-closure checks, not Microsoft tenant consent,
real-provider behavior, installed-host isolation or an end-user sign-in proof.

## 3. Product features affected

- **Microsoft connection, renewal and account/tenant isolation:**
  `runtime/profiles/integrations/microsoft-native{,-cli}.mjs` imports upstream
  authentication/cache internals; `internal/daemon/integrations/microsoft_linux.go`
  owns registration, verification, native grant import and generated guidance.
- **Mail, drafts, attachments, calendar and contacts:** the Outlook allowlist in
  `microsoft_linux.go`, the areas in `internal/msmcp/areas.go`, and the shared
  process/relay under `internal/msmcp` expose upstream schemas/results.
- **OneDrive/SharePoint search, browsing and writes; Teams reads/sends:** the
  file and Teams allowlists in the same adapter plus the carried scope patch.
  Path/query fixes affect their requests; If-Match is newly usable on supported
  file writes without introducing new tool names.
- **Confirmation before sending/deleting/sharing:**
  `internal/daemon/microsoft-permission.mjs` and `internal/msmcp` guard these
  calls. The bump must not widen the tool surface or bypass these checks.
- **Settings/administration visibility, indirectly:**
  `web/src/components/Integrations.tsx`, `MicrosoftLevels.tsx`,
  `MicrosoftOrganisations.tsx` and `ServerIntegrations.tsx` display the product's
  connection/consent model; none needs changing for this bump. [P2–P4]

## 4. New capabilities: proposals only

1. **Shared non-default calendars:** upstream adds `list-shared-calendars` and
   `get-shared-specific-calendar-view`, requiring `Calendars.Read.Shared`.
   Habitat would need an explicit allowlist/area decision, consent and access
   modeling, then discovery and permission tests. Do not enable with the pin.
2. **SharePoint document-library list metadata:** seven new tools cover list/site
   content types, site columns, a drive's backing list, its columns/items and a
   drive item's list item. They use Sites.Read.All or Sites.Selected alternatives.
   Add only after choosing the files surface and reviewing scope handling for
   existing read/write grants; extend patch/tests if their scope metadata needs
   Habitat's ReadWrite.All alternatives. They are currently outside the allowlist.
3. **Safer conditional file updates:** supported writes now accept If-Match.
   Existing tools can expose this automatically; a deliberate product improvement
   could teach agents to retain ETags and treat precondition failure as a conflict,
   with a synthetic stale-ETag test rather than silently retrying an overwrite.
4. **Stricter calls and calendar defaults:** consider enabling strict parameters
   or exposing a default time zone only with a policy/configuration decision and
   tests. Neither option is needed for compatibility. Per-account scope ceilings
   are not a reason to weaken Habitat's separately pinned account contexts.
5. **Mail efficiency:** all-folder paginated `read-mail-text`, recipient limits
   and compact drafts already flow through allowed tool descriptions. Optional
   guidance could teach continuation, fetching complete recipient lists and
   explicitly requesting quoted history. The upstream mail-draft MCP App's UI
   is not automatically a Habitat feature; adopting it would require separate
   MCP Apps rendering/support and a confirmation-boundary review. [U3–U5; P2–P4]

## 5. Evidence and limits

Executed without changing the product pin or locks:

- Downloaded both npm tarballs and compared their metadata, LICENSE and
  dependency declarations; verified their SHA-512 digests and registry signatures.
- Inspected GitHub release notes and the complete 24-commit comparison's file
  list and relevant authentication, tool, endpoint, CLI and dependency patches.
- Regenerated a copied product lock, installed its 190 packages with scripts
  disabled, and successfully ran `npm audit signatures`.
- Executed `microsoft-native.test.mjs` against that candidate install: all four
  reported groups passed (import/reload/rotation/refusal; reconnect; verify/CLI;
  guest and wrong-account refusal). Interpreter was **22.23.2**, not the shipped
  22.23.5; this is useful compatibility evidence, not native archive acceptance.
- Applied the real build scope-patch function in scratch after changing only
  its version field, then ran `testdata/microsoft-file-writes.mjs` with the
  product's exact enabled-tool regex: synthetic request checks passed.
- Evaluated candidate mail/calendar/contacts presets: after the product's
  existing sign-in/permanent-delete/list-rooms exclusions, the set equals
  `microsoftOutlookTools`. No preset-driven allowlist decision is necessary.

Report checks: `python3 scripts/validate-project-view.py` passed (15 pages);
`git diff --check` passed. Only this research document is changed.

No full Go suite, two-architecture archives, provider login or vulnerability
advisory audit was run. Signature verification is not a vulnerability scan.
The fresh release and unexecuted archive checks are explicit residuals for the
bump's normal acceptance, not evidence of a regression requiring a hold.

## Sources

Upstream sources were fetched directly; versioned package contents, not current
README claims alone, determine the conclusions.

- **U1 — npm full registry metadata:**
  `https://registry.npmjs.org/@softeria%2fms-365-mcp-server`
- **U2 — published packages**, including package.json, LICENSE and dist files:
  `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.191.0.tgz`
  and
  `https://registry.npmjs.org/@softeria/ms-365-mcp-server/-/ms-365-mcp-server-0.203.2.tgz`
- **U3 — exact source comparison:**
  `https://github.com/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.203.2`
  (API: `https://api.github.com/repos/Softeria/ms-365-mcp-server/compare/v0.191.0...v0.203.2`).
- **U4 — release notes:**
  `https://github.com/Softeria/ms-365-mcp-server/releases/tag/v0.203.2`
  and preceding releases returned by
  `https://api.github.com/repos/Softeria/ms-365-mcp-server/releases?per_page=50`.
- **U5 — versioned implementation and README:**
  `https://github.com/Softeria/ms-365-mcp-server/tree/v0.203.2/src`, particularly
  `auth.ts`, `cli.ts`, `graph-tools.ts`, `endpoints.json`, `lib/mail-text.ts`,
  `lib/query-parameter-schema.ts` and `lib/account-allowed-scopes.ts`.
- **U6 — registry signing keys:** `https://registry.npmjs.org/-/npm/v1/keys`.
- **U7 — candidate publish/provenance attestations:**
  `https://registry.npmjs.org/-/npm/v1/attestations/@softeria%2fms-365-mcp-server@0.203.2`.
- **P1:** `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json}`.
- **P2:** `internal/daemon/integrations/microsoft_linux.go` and
  `microsoft_server_linux.go`; `runtime/profiles/integrations/microsoft-native.mjs`.
- **P3:** `internal/msmcp/areas.go`, the package's relay implementation, and
  `internal/daemon/microsoft-permission.mjs`.
- **P4:** `internal/daemon/integrations/microsoft_search_linux_test.go`,
  `microsoft_native_linux_test.go`, `testdata/microsoft-file-writes.mjs`, and
  `runtime/profiles/integrations/microsoft-native.test.mjs`.
- **P5:** `scripts/integrations-runtime-build.py`, `build-profile-runtime.sh`,
  `test-profile-runtime-build.py`, `test-integrations-runtime.py`, and
  `runtime/profiles/integrations/ms-365-mcp-server-scopes.json`.
- **P6:** `TESTING.md`, `docs/operations.md` (Build and verify runtime archives),
  `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, and
  `internal/host/release_closure_linux.go`.
