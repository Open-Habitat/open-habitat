Verdict: safe-to-bump

# MSAL Node 7.2.4 runtime assessment

Assessed 2026-12-02 at approximately 19:45 UTC against product revision
`1794342a5`. This is a mechanical integrations dependency update, not permission
to enable proof-of-possession authentication. No production inputs were changed.

## 1. Installability and upstream changes

**Compatible with the pinned runtime.** Both MSAL Node versions require Node
`>=20`; the actual core and integrations locks pin **22.23.5**, not the older
version named in TESTING.md's general setup paragraph. MSAL Common retains its
`>=0.8.0` declaration. Neither changed package declares CPU/OS restrictions,
optional dependencies or bundled dependencies. [S1, S2, R1]

The Node release notes list only the exact Common dependency change,
`16.17.0 → 16.18.0`; `jsonwebtoken: ^9.0.0` is unchanged. Common adds opaque
DPoP nonce forwarding and resource-proof support, and fixes authentication-header
nonce parsing. No breaking change or migration is announced. [S3, S4]

Downloaded all four npm tarballs and verified their SHA-512 SRI against registry
metadata. Comparing published `dist/*.mjs` files after removing version banners
shows **no MSAL Node implementation change except its version constant**. Common's
actual changes are optional nonce-provider plumbing through authorization-code,
refresh and silent clients; DPoP nonce validation/origin canonicalization; fresh
resource-proof support with signing-key references held in a WeakMap; and
`AuthenticationHeaderParser` preserving opaque values, quoted commas, equals
signs and escapes while respecting PoP challenge boundaries. The existing
Bearer result path remains available without a nonce provider. [S1–S4]

The GitHub tag comparison was also inspected. Its checked-in package versions
lag the published versions (Node `7.2.2 → 7.2.3` in that comparison), and it includes
unrelated monorepo documentation changes. Consequently it is **not** treated as
an exact npm artifact diff: the verified published tarballs above determine this
assessment. This is a source-to-package traceability limitation, not evidence
that the package gained the unrelated browser features. [S5]

### Licence and dependency closure

Both changed packages remain MIT; their shipped LICENSE files are byte-identical
to their predecessors. Common still has no runtime dependencies. Neither package
contains a bundled `node_modules` dependency tree. An isolated lock regeneration
changed only the root dependency declaration and the top-level Node/Common
records. `jsonwebtoken` stays **9.0.3 (MIT)** and every other dependency record is
unchanged: no new dependency or transitive licence change was introduced. This
includes the separate MSAL Node **6.0.1** below `@azure/identity`, which must not
be swept into this bump. [S1, S2, R1; isolated lock experiment]

### Supply-chain signals

- Registry `latest` is 7.2.4; its publication timestamp is
  **2026-12-02T01:00:44.478Z**, about 18 hours 45 minutes old at inspection.
  Common 16.18.0 was published at **01:01:17.254Z**. Neither candidate is marked
  deprecated; neither is superseded in the fetched registry metadata. The
  short release age means limited field exposure, not a proven regression. [S1, S2]
- Maintainer lists, publishing identity and repository URL are unchanged across
  each old/new pair; the repository remains Microsoft's AzureAD MSAL JS
  repository. No personal publisher identities are reproduced here. [S1, S2]
- All four version records carry registry signatures under key
  `SHA256:DhQ8wR5APBvFHLF/+Tc+AYvPOdTpcIDqOhxsBHRwC7U`. Both listed signatures
  per record verified cryptographically using the registry public key and the
  `name@version:integrity` payload. This proves registry signing, **not build
  provenance**. [S1, S2, S6; local verification]
- No `dist.attestations` is advertised for either old or new version. Therefore
  no npm provenance attestation was available to verify. GitHub's verified
  release-commit marker is not a substitute. This is unchanged from the current
  pins, but a real assurance limit. [S1–S3]
- No `preinstall`, `install` or `postinstall` scripts are present. The unchanged
  `prepack` scripts build upstream packages before publication, not during
  consumer installation. The product additionally installs with
  `npm ci --ignore-scripts`. [S1, S2, R2]

### Both archive targets and size

These changed packages are JavaScript/types/source maps, not native modules;
there are no `.node` binaries or per-architecture downloads in them. The same
npm bytes apply to **linux-amd64 and linux-arm64**. Existing optional/native
packages elsewhere in the integration closure remain unchanged. [S1, S2, R1]

| Package | Compressed tarball bytes, old → new | Registry unpacked bytes, old → new |
| --- | ---: | ---: |
| MSAL Node | 483,397 → 485,161 | 2,573,880 → 2,584,404 |
| MSAL Common | 495,470 → 501,901 | 3,021,526 → 3,065,291 |

Combined delta is **8,195 download bytes / 54,289 unpacked bytes** on either
architecture. These are package measurements, not a claimed final archive delta:
whole-archive compression and generated records must be measured by the build.
Native target builds remain required because the complete profile runs locked
Node/npm, not because this MSAL change adds native code. [S1, S2, R2, R5]

## 2. Mechanical bump scope and focused proof

Update `runtime/profiles/integrations/package.json` to exact 7.2.4 and regenerate
its `package-lock.json` with `--package-lock-only --ignore-scripts`. Review the
root declaration and the two changed package records, including Common 16.18.0's
integrity. Preserve deduplication: `@softeria/ms-365-mcp-server` accepts `^7.1.1`
and must resolve the same top-level MSAL as the adapter, whose error classifier
uses `instanceof AuthError`. The scratch resolution satisfied this invariant.
[R1, R3, R4]

Also raise the exact assertion in `scripts/test-integrations-runtime.py` from
7.2.3 to 7.2.4. No MSAL-specific version constant was found in the host closure
verifier: its npm checks consume the shipped lock. Do not change Node's verifier
constants, core pins or native tool versions. [R4]

**Do not regenerate unrelated records:** integrations `artifact-lock.json`
contains native downloads, Node and tool SHA-256s, not an MSAL tarball or a digest
of `package-lock.json`; its checked-in SHA-256s therefore remain unchanged.
There is no MSAL Cargo/crate record. Core Rust locks, native Go notices, Ubuntu
requirements, `runtime/core/browser-lock.json` and `web/package-lock.json` need
no change. The profile builder copies npm licences and regenerates component/file
SHA-256 inventories, archive digest and `artifact.json`; the release manifest
must then be regenerated for the new archive bytes. No hand-maintained blanket
notice replaces the two retained MIT files. [R1, R2, R4, R5]

The carried patch is `ms-365-mcp-server-scopes.json`, applied by
`patch_ms365_scopes` in `scripts/integrations-runtime-build.py`. It patches the
MCP server's endpoint scopes, not MSAL. Preserve it and its fail-closed version/
metadata guards; no patch rebase is indicated by this dependency-only change.
[R2, R3]

Focused acceptance for the eventual bump:

1. Isolated lock diff and `npm ci --ignore-scripts`; run
   `node --test microsoft-native.test.mjs` with all sibling fixture/CLI files
   beside the candidate installed dependencies. This exercises import, native
   cache reload, rotation, stale-key reconnect, refusal classification, guest
   identity and multiple-account denial. Repeat under the **locked 22.23.5**.
2. `python3 scripts/test-profile-runtime-build.py` for build/target invariants;
   focused Go tests for `./internal/daemon/integrations`,
   `./internal/msmcp` and `./internal/host` release-closure checks.
3. Build integrations with `scripts/build-profile-runtime.sh --target linux-amd64
   integrations <fresh-output>` and separately `linux-arm64` on native
   builders. Run `python3 scripts/test-integrations-runtime.py <output>
   <core-runtime>` on each: it checks sealed bytes, notices, complete npm closure,
   shared MSAL identity, scope patch, wrappers and interpreter.
4. Exercise `TestMicrosoftSingleGrantNativeRuntime` using
   `OH_TEST_MICROSOFT_RUNTIME` and `OH_TEST_RCLONE` from the built profile, plus
   its required fixture files. Generate and verify each target's complete
   core/integrations release manifest as documented in operations. These are
   synthetic-provider/build checks, not real Microsoft tenant acceptance.
   [R2–R5]

**Evidence actually obtained here:** candidate lock regeneration and script-free
installation succeeded in disposable scratch. Only the expected three lock
records changed. The full existing `microsoft-native.test.mjs` passed on ambient
**Node 22.23.2** after completing the scratch copy with its fixture and CLI;
initial incomplete copies failed on missing sibling files, not on MSAL behavior.
This supports compatibility but does not qualify 22.23.5 or arm64. Neither native
archive build, full Go suite nor live-provider sign-in was run in this research.

## 3. Product features touched

- `runtime/profiles/integrations/microsoft-native.mjs` and
  `microsoft-native-cli.mjs`: Microsoft grant import, encrypted native cache
  reload, forced silent renewal, tenant/home-account pinning, scope discovery
  and typed health/refusal results. `verifyGrant` sends a **Bearer** Graph request,
  not DPoP. [R3]
- `internal/daemon/integrations/microsoft_linux.go`, the adjacent
  `microsoft_*_linux.go` helpers and `catalog_linux.go`: Microsoft connection
  lifecycle, tenant-specific account selection and tool binding. The native
  integration test also covers the connected OneDrive/rclone workflow; rclone
  itself is not upgraded. [R3, R4]
- `internal/msmcp/` and the locked `@softeria/ms-365-mcp-server`: agent
  access to Microsoft mail, calendar, contacts and file operations using the
  user's existing grant and access restrictions. The dependency bump adds no
  scopes and changes no MCP tool contract. [R1, R3]

This is not gateway/browser login, not the browser profile's MSAL upgrade, and
not a new credential authority. [R1, R3]

## 4. New capabilities, separate from the bump

Common now supplies better nonce handling and fresh DPoP resource proofs.
**No new user-facing feature is automatically available in Habitat's existing
Bearer integration.** A future proof-of-possession design would need a supported
Node/platform path, tenant/resource support, key ownership and persistence,
origin-scoped opaque nonce handling, challenge/retry limits, proof headers on
Graph calls, and tests for tenant separation and concurrent requests. It must
also establish support for both Linux targets; browser-only `loadDpopNonce`
release notes do not establish Node support. Do not enable a broker or replace
Bearer headers as part of this bump. Recommendation: retain this as a possible
future investigation only if a concrete tenant requirement appears, not a
scheduled implementation. [S3, S4; product gap inferred from R3]

## 5. Verdict rationale

**safe-to-bump:** published runtime code and the isolated lock/test experiment
show no product adaptation requirement. Engine and licence requirements are
unchanged, signatures and tarball integrity verify, and the changed Common
capabilities do not require enabling a new authentication contract. The exact
version test assertion and generated archive inventory are mechanical updates.
Same-day release age and absent build provenance remain explicit assurance
limits; the focused target checks above still belong to the bump, not this
research approval.

Documentation validation: `git diff --check` passed. The project-view validator
was run and is blocked by two pre-existing links in
`issues/cross-workspace-file-links/result.md` (`~/.profile` and `/help`), outside
this report; those files were not changed.

## Sources

Upstream sources retrieved 2026-12-02; tarball comparisons and size/signature
measurements were made against the versions served by these registry records.

- **S1:** [MSAL Node registry metadata](https://registry.npmjs.org/@azure%2fmsal-node), version records 7.2.3 and 7.2.4 and their `dist.tarball` artifacts.
- **S2:** [MSAL Common registry metadata](https://registry.npmjs.org/@azure%2fmsal-common), version records 16.17.0 and 16.18.0 and their `dist.tarball` artifacts.
- **S3:** [MSAL Node 7.2.4 release](https://github.com/AzureAD/microsoft-authentication-library-for-js/releases/tag/msal-node-v7.2.4).
- **S4:** [MSAL Common 16.18.0 release](https://github.com/AzureAD/microsoft-authentication-library-for-js/releases/tag/msal-common-v16.18.0), linking upstream changes #8819 and #9015.
- **S5:** [Node release-tag comparison](https://github.com/AzureAD/microsoft-authentication-library-for-js/compare/msal-node-v7.2.3...msal-node-v7.2.4); interpreted with the package-version caveat above.
- **S6:** [npm registry public signing keys](https://registry.npmjs.org/-/npm/v1/keys).
- **R1:** `runtime/profiles/integrations/{package.json,package-lock.json,artifact-lock.json}`; `runtime/core/artifact-lock.json`.
- **R2:** `scripts/build-profile-runtime.sh`; `scripts/integrations-runtime-build.py`.
- **R3:** `runtime/profiles/integrations/{microsoft-native.mjs,microsoft-native-cli.mjs,microsoft-native.test.mjs,synthetic-entra.mjs,ms-365-mcp-server-scopes.json}`; `internal/daemon/integrations/`; `internal/msmcp/`.
- **R4:** `scripts/test-integrations-runtime.py`; `scripts/test-profile-runtime-build.py`; `internal/host/release_closure_linux.go`; `internal/daemon/integrations/microsoft_native_linux_test.go`.
- **R5:** `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”; `runtime/core/AGENTS.md`; `runtime/profiles/AGENTS.md`.
