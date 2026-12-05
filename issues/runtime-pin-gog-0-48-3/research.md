Verdict: safe-to-bump

# gog 0.48.0 → 0.48.3 runtime assessment

Assessed against product revision `5c54c7fcd` and upstream commit
`20776018fcc217daa419ea515125b4bb2ace81c8`. Sources were checked on
2026-12-05 around 22:00 UTC. This is a recommendation for the mechanical bump,
not a claim that rebuilt runtime archives or live Google workflows have passed.

## 1. Installability and upstream changes

**Installable on both archive targets.** This component is a standalone Go
executable, not an npm package. Node engines, npm registry signatures, npm
provenance and npm install scripts are therefore not applicable to its delivery.
The product's actual Node pin is **22.23.5** in
`runtime/core/artifact-lock.json`; gog neither uses nor changes it. Source builds
retain Go 1.26.0 as their minimum and move the preferred toolchain from 1.27.3 to
1.27.4. Both downloaded Linux binaries embed Go 1.27.4 and `CGO_ENABLED=0`.
Their ELF headers identify static x86-64 and AArch64 executables; neither needs
Node native modules, a libc upgrade or a runtime downloader. Sources: [U1],
[U4], [U5], inspected release binaries, and the product artifact locks.

### Compatibility

The complete GitHub comparison contains 17 commits and 113 changed files.
No CLI removal, required configuration migration or token-storage schema change
was found. There are intentional observable corrections, not an assertion of
identical behavior:

- **0.48.1:** safer reply-all/default auto-replies exclude send-as aliases;
  automatic replies stop if alias discovery fails. Calendar fixes cover paging,
  recurring future-instance updates, validation and free/busy warnings. Gmail
  watch drains history pages before advancing its cursor. Sheets preserves
  numeric JSON precision; several empty lists become `[]` rather than `null`.
  Drive downloads follow shortcuts, Tasks accepts explicit field clearing, and
  Contacts search applies Google's 30-result ceiling. Upstream identifies the
  toolchain update as addressing GO-2026-6859; this report did not independently
  audit that vulnerability. [U2, U4]
- **0.48.2:** concurrent requests in a retry transport share a rate-limit pause;
  a request stops after 12 rate-limit responses or its two-minute retry budget.
  Automatic reauthorization omits a stored Ads grant unless the command needs
  Ads, avoiding an unrelated passkey gate. These are relevant to agent-run
  commands, but Habitat does not request Ads in its Google connection. [U3, U4]
- **0.48.3:** missing service-account keyring entries get actionable restoration
  guidance. Encryption dependencies change, but source explicitly preserves
  X25519 backup identities and recipients; no hybrid-key migration is introduced.
  [U1, U4]

Habitat parses `auth list` account/scopes output and token export, not the
changed comments/labels/Sheets list shapes. It imports OAuth credentials and
tokens rather than delegating browser sign-in to gog's auto-reauthorization.
Its status probes use Gmail labels, Calendar calendars and Contacts list, not
Contacts search. The transport still observes request context cancellation;
longer quota retries do not require changing product deadlines. These are
source-grounded compatibility conclusions, not live API evidence. Product
sources: `internal/daemon/integrations/google_linux.go` (`gogCommand`,
`googleGrant`, `CheckGrant`, login `commit`, `googleExportRefresh`); upstream:
[U4], especially `internal/googleapi/transport.go` and
`internal/googleauth/reauth.go`.

### Licences and dependencies

The project remains MIT. Generated candidate notices successfully from **both**
binaries with `scripts/go-binary-notices.py generate` into disposable scratch.
Their canonical module blocks are identical. Compared with the committed
0.48.0 notice, the set of linked dependency module paths is unchanged, and all
**70 licence/patent text sections are byte-identical** after separating their
version-bearing headings. This includes the main-module licence and linked Go
runtime licence. No new licence supplement or redistribution obligation was
identified. The existing JSON5 supplement remains necessary. This establishes
notice-text continuity, not a general legal or vulnerability audit. [U4, U6;
`runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES`,
`scripts/go-binary-notices.py`]

Notable version changes are age 1.3.2 → 1.4.0, jose2go 1.11.0 → 1.13.0,
mcp-go 1.5.0 → 1.7.0, Pub/Sub 2.8.1 → 2.9.0, Google API 0.311.0 → 0.317.0,
and networking/OAuth/Google-auth updates. `golang.org/x/tools` leaves the
source's indirect requirements; it was not in the old shipped binary's module
list. No unexpected new linked dependency was found. The npm/pnpm changes
inside upstream's tracking-worker project are not shipped in these Linux
archives: each archive contains only the directory entry and `./gog`. [U4, U5;
release archive inspection]

### Supply chain and release age

- GitHub's latest-release API still names **v0.48.3**, published
  **2026-12-05T20:29:29Z**, non-draft and non-prerelease. It was less than two
  hours old at inspection: little field soak, but no observed superseding
  release or withdrawn asset. Asset downloads succeeded. [U1, U7]
- The repository remains `openclaw/gogcli`, active and MIT. The compared range
  changes neither the release workflow, signed-tag allowlist, nor GoReleaser
  configuration. No repository transfer or signing-policy change is indicated
  by those sources; they cannot prove the absence of off-repository access
  changes. [U4, U5, U8]
- GitHub reports the annotated v0.48.3 tag's SSH signature as verified, pointing
  at the commit above. The release workflow requires signed tags and requests
  non-Darwin reproducible rebuilds. It calls a shared workflow by mutable `@v1`,
  an existing trust dependency rather than a new one. Local reproduction and
  independent signature verification were not performed. [U8, U9]
- Downloaded archive SHA-256 values match GitHub's asset metadata (below).
  GitHub's repository-attestation endpoint returned **404 for both Linux
  archive digests**. Thus no Linux provenance attestation was verified; neither
  checksum agreement nor a signed source tag proves build provenance.
  `SIGNING-MANIFEST.json` covers Darwin signing/notarization only, not Linux.
  This is a disclosed existing release-channel limitation, not evidence of
  compromise. [U1, U10]
- The Go module proxy resolves v0.48.3 to the same commit. Notice generation
  downloaded module sources through the Go proxy/checksum database and checked
  their sums against embedded build information. No downloaded install script
  is run by the product's native-tool extraction path. [U6;
  `scripts/go-binary-notices.py`, `scripts/integrations-runtime-build.py`]

### Target assets

All sizes are bytes; compressed deltas are relative to the 0.48.0 GitHub assets.
There is no full-profile archive-size measurement yet. [U1, U11; local `stat`,
`file`, SHA-256 and embedded-build-info inspection]

| Target | 0.48.3 archive size | Change | Extracted executable |
| --- | ---: | ---: | ---: |
| linux-amd64 | 15,056,590 | +37,963 (~0.25%) | 45,334,688 |
| linux-arm64 | 13,556,508 | +33,896 (~0.25%) | 41,615,520 |

Assets are `gogcli_0.48.3_linux_amd64.tar.gz` and
`gogcli_0.48.3_linux_arm64.tar.gz`, under the v0.48.3 release download directory.

```text
linux-amd64 sha256 b39bcf79392def0f6df58d317c78b971dfbc7a3afae2a228b9fb1f675e0419e2
linux-arm64 sha256 f204c043817812652aa2fc0ea07f6c1e704b534abd51a57563815a8a5c732dfb
```

## 2. Product bump scope and proof

The implementation should change only mechanical packaging inputs and matching
acceptance expectations:

1. `runtime/profiles/integrations/artifact-lock.json`: both target archive
   filenames/URLs/digests and both gog tool version/archive records. Preserve
   `./gog`, MIT and the existing licence-file/Go-notice associations. The MIT
   download itself need not change because its text is unchanged.
2. Regenerate `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES` with
   `python3 scripts/go-binary-notices.py generate --out OUTPUT AMD64_GOG ARM64_GOG`.
   Do not merely replace its version heading: embedded dependency versions and
   sums have changed. Generation from the candidate binaries already passed in
   this research run; the generated file was deliberately not installed.
3. Raise the gog version accepted by `internal/host/integrations_linux.go`,
   its fixtures in `internal/host/integrations_linux_test.go`, and the two
   version expectations in `scripts/test-integrations-runtime.py`.
4. Rebuild integrations for each target on a native target builder. The builder
   regenerates file/component records and notices in the archive; produce fresh
   artifact descriptors and a release manifest/digest using `runtime-release`.
   An old integrations archive cannot satisfy the new verifier pin.

**Not affected:** core or integrations `package-lock.json`, browser locks, web
lock, Rust Cargo/crate licence records, Ubuntu requirements and Node pin.
The Go notices are gog's dependency record; there is no product gog `go.sum`
to regenerate. No carried gog source patch exists: the builder extracts the
upstream executable unchanged. The Microsoft scope patch and core provider
patches remain unrelated. Sources: both runtime artifact locks,
`scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`,
`internal/host/integrations_linux.go`, `TESTING.md`, and
`docs/operations.md` (“Build and verify runtime archives”).

### Focused acceptance for the bump

- `python3 scripts/test-profile-runtime-build.py` checks target-lock agreement,
  build inventory and notice binding, including refusals.
- Run `./scripts/test-focused.sh --area go --go-package ./internal/host` and
  `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`.
  Relevant cases include `TestIntegrationsClosurePinsTools`,
  `TestMergeIntegrationToolsKeepsAppSections`, the Google connect/native-store,
  grant, account-isolation and level-change cases. Existing fake-tool tests
  establish adapter behavior, not native gog compatibility.
- For each architecture build with
  `./scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT`,
  then run `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME`
  and the manifest/closure verification from `docs/operations.md`. Check exact
  version, ELF target, digests and complete licence membership.
- Repeat the synthetic native token-store smoke below against each target's
  extracted executable. This specifically checks the product's file-keyring
  contract after the JOSE dependency update, beyond `--version`.

No wire schema or UI change is indicated. These checks are sufficient to judge
a mechanical bump; real consent, refresh and Google operations still require
normal release/live acceptance and are not proved by packaging tests.

### Evidence actually obtained in this research run

- Downloaded and hashed both candidate archives; inspected both ELF/build-info
  records and archive members. Confirmed identical cross-target module lists,
  Go 1.27.4, static linking and clean upstream commit identity.
- Generated combined notices and compared all 70 licence/patent sections with
  the checked-in predecessor; all text sections match.
- Executed amd64 `--version`, credential import, synthetic token import,
  `auth list` and token export with the same `--home --no-input --json` and
  file-keyring settings the adapter uses. Confirmed both expected encoded
  token filenames, scopes/services preservation, and export JSON followed by
  its summary. Only disposable synthetic credentials were used, with no Google
  API calls. Export via the harness's direct stdout descriptor initially failed
  opening `/dev/stdout`; rerunning with a captured subprocess pipe, as the
  daemon uses, passed. That is not a candidate regression.
- ARM64 was inspected, not executed. Product builds, Go suites, upstream tests,
  live OAuth, quota retries and Google operations were **not run** here.
- Report-only validation: `python3 scripts/validate-project-view.py` passed
  (15 pages); `git diff --check` and the staged whitespace check passed.

## 3. Product features touched

| Feature | Product code path | Effect |
| --- | --- | --- |
| Google connection, grant display and permission changes | `internal/daemon/integrations/google_linux.go` (login, grant and level-change methods) | Native credential/token import, scopes readback, export for revocation; contracts remain compatible in inspected source and amd64 smoke. |
| Connection health for mail/calendar/contacts | `google_linux.go:CheckGrant` | API-client and retry changes affect subprocess timing; context cancellation remains supported. |
| Credential cleanup and ownership | `internal/daemon/integrations/google_files_linux.go`, token helpers in `google_linux.go` | Existing native file-keyring names remain intact; no store migration needed. |
| Agents using Gmail, Calendar, Contacts, Drive and native documents | `google_linux.go:Skill`, `internal/daemon/integrations/testdata/remote-mcp/full-skill.md` | Agents inherit corrected replies, paging, shortcut downloads and Sheets output through the existing CLI recipe. No new product protocol. |
| Delivered tools and release acceptance | `internal/host/integrations_linux.go`, `scripts/integrations-runtime-build.py` | New binary bytes, accepted version and notices; other integration tools unchanged. |

Drive file synchronization remains rclone-owned; gog's shortcut behavior is an
online-agent improvement, not a change to the sync engine. Sources: named
product paths and upstream comparison [U4].

## 4. Capabilities and conductor proposals

There is no new service integration in these patch releases. Most benefits
arrive automatically through the already-shipped command recipe. Do not expand
the product during the pin bump.

- **Optional shortcut-aware document guidance:** agents can now download/export
  a Drive shortcut target reliably. A later skill refinement could distinguish
  online shortcut resolution from ordinary rclone-synced files, validated with
  synthetic shortcut/export examples. No new OAuth scope or UI is implied by
  this proposal. [U2, U4; `google_linux.go:Skill`]
- **Defer service-account support:** improved missing-key recovery is useful
  upstream, but Habitat currently connects Google through user OAuth. Exposing
  service-account setup would need an explicit identity/scope design, secure
  key import and rotation, per-user isolation tests and recovery UI; it is not
  unlocked merely by raising this pin. [U1, U4; Google login implementation]

## 5. Verdict rationale

**safe-to-bump:** both official target artifacts are available and inspected;
licence texts and dependency membership remain stable; native OAuth-store
commands consumed by Habitat passed the amd64 smoke; no product behavior or
contract adaptation was identified. Version expectations and generated notices
are mechanical changes. The very short release age, missing verified Linux
attestation, unexecuted ARM64 binary and untested live providers remain explicit
limits, not claims of qualification. Recheck latest-release metadata when
implementing; this verdict is specifically for v0.48.3. [U1–U11 and the
repository evidence above]

## Upstream sources

- [U1 — v0.48.3 release and asset metadata](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.48.3)
- [U2 — v0.48.1 release notes](https://github.com/openclaw/gogcli/releases/tag/v0.48.1)
- [U3 — v0.48.2 release notes](https://github.com/openclaw/gogcli/releases/tag/v0.48.2)
- [U4 — complete version comparison, patches and commits](https://api.github.com/repos/openclaw/gogcli/compare/v0.48.0...v0.48.3)
- [U5 — tagged GoReleaser configuration](https://github.com/openclaw/gogcli/blob/v0.48.3/.goreleaser.yaml)
- [U6 — Go module registry identity](https://proxy.golang.org/github.com/openclaw/gogcli/@v/v0.48.3.info); [tagged module requirements](https://github.com/openclaw/gogcli/blob/v0.48.3/go.mod); [MIT licence](https://github.com/openclaw/gogcli/blob/v0.48.3/LICENSE)
- [U7 — latest release endpoint](https://api.github.com/repos/openclaw/gogcli/releases/latest)
- [U8 — tagged release workflow](https://github.com/openclaw/gogcli/blob/v0.48.3/.github/workflows/release-unified.yml); [repository metadata](https://api.github.com/repos/openclaw/gogcli)
- [U9 — annotated tag verification](https://api.github.com/repos/openclaw/gogcli/git/tags/a77c7ceb250662b06e2e5fab32e8723fc1ae0211)
- [U10 — signing manifest](https://github.com/openclaw/gogcli/releases/download/v0.48.3/SIGNING-MANIFEST.json); [amd64 attestation lookup](https://api.github.com/repos/openclaw/gogcli/attestations/sha256:b39bcf79392def0f6df58d317c78b971dfbc7a3afae2a228b9fb1f675e0419e2); [arm64 attestation lookup](https://api.github.com/repos/openclaw/gogcli/attestations/sha256:f204c043817812652aa2fc0ea07f6c1e704b534abd51a57563815a8a5c732dfb)
- [U11 — v0.48.0 asset metadata](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.48.0)
