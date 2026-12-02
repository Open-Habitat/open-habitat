Verdict: safe-to-bump

# gog 0.48.0 → 0.48.2

Assessed 2026-12-02 against product revision `d8a5157a4` and upstream tag commit `a0e091ae3780db5206780de182d5033711f9b759`. This is a native Go executable update, not an npm update. The changes improve existing commands without requiring an Open Habitat contract or authority change. The bump must include regenerated Go notices and the verifier/test version expectations, not merely download URLs. Qualification of the resulting integrations archives remains the bump worker's responsibility.

## 1. Installability and upstream changes

### Compatibility

The complete comparison contains 12 commits. No command removal, token-store migration, OAuth import/export format change, or change to the home/keyring flags used by the product was found. There are observable fixes, not a promise of byte-identical command output: [U1–U3]

- 0.48.1 fixes Calendar pagination, recurring-series truncation and free/busy handling; malformed time windows and attendee clears now fail validation. Contacts search enforces Google's 30-result ceiling and warns about larger limits.
- Gmail reply-all and auto-reply exclude send-as aliases; default auto-reply stops if alias discovery fails. Forwarding retains HTML-only originals in its text part, and watch history reads all pages before advancing its cursor.
- Sheets append preserves numeric JSON tokens; text output keeps multiline cells on one line. Empty Drive labels, Drive/Docs comments and Sheets notes/links become arrays rather than null, including results-only output. Drive shortcut downloads resolve the target, comma-containing label fields work, Tasks clears are sent explicitly, and Sites false booleans survive serialization.
- 0.48.2 shares throttling pauses between concurrent requests on a transport. Its rate-limit budget is 12 rate-limit responses or two minutes, with ordinary backoff capped at eight seconds; explicit Retry-After can wait up to 60 seconds. Cancellation remains context-aware. The two-minute budget is a request retry budget, not an overall command deadline.
- Automatic reauthorization omits a stored Ads grant unless the command needs Ads. This deliberately narrows replayed consent rather than letting an unrelated Ads passkey challenge block other services. Open Habitat's Google connector requests mail/calendar/contacts/Drive-related access, not Ads; its native auth-list/import/export operations are unchanged. No product timeout change is required: agent API commands are separate from daemon token-store operations. [U3, P3]

The source minimum remains Go 1.26.0; the toolchain changes from Go 1.27.3 to 1.27.4. Both downloaded binaries embed `go1.27.4`. Upstream attributes the toolchain update to GO-2026-6859; this report did not separately audit that advisory. Running these static executables requires neither Go nor Node. The product actually pins Node **22.23.5** in `runtime/core/artifact-lock.json`, independently of the older value in TESTING.md. No Node engine conflict or npm native-module build is introduced. [U2–U4, P1]

### Distribution, integrity and supply chain

At inspection the releases API's latest stable release was still v0.48.2: published **2026-11-28 at 21:41:07 UTC**, roughly four days old, not a draft or prerelease, and not superseded. The API reports `immutable: false`; record exact digests rather than trusting a mutable tag URL alone. Both Linux downloads matched their GitHub API asset digests and upstream checksum entries. [U1, U5]

| Target | Archive bytes (0.48.2) | Change from 0.48.0 | Executable bytes | SHA-256 of archive |
| --- | ---: | ---: | ---: | --- |
| linux-amd64 | 15,046,681 | +28,054 | 45,310,112 | `c7b36811552604714006891a5856feb8cfb98b580e9a5eec1888b554acc5cba1` |
| linux-arm64 | 13,547,555 | +24,943 | 41,549,984 | `1c6e36aab691910e7eb22098cabe8708fcc3c0bbd88b7254fc50dfccb0163553` |

The filenames are `gogcli_0.48.2_linux_amd64.tar.gz` and `gogcli_0.48.2_linux_arm64.tar.gz`; the existing `./gog` member layout is retained. ELF inspection identifies static x86-64 and AArch64 binaries, consistent with the unchanged Linux `CGO_ENABLED=0` release configuration. There is no runtime architecture download or new shared-library requirement. Archive-size differences above are upstream tarballs, not predictions of the final integrations archive's compression. [U4–U5; downloaded-byte inspection]

The signed annotated tag verified successfully against the tag's checked-in allowed-signers policy. That policy, release workflow, GoReleaser configuration and top-level LICENSE have no changes between the two tags. Repository/module identity remains `openclaw/gogcli` / `github.com/openclaw/gogcli`; no ownership transition is evidenced by this comparison, although git cannot establish all administrative maintainer changes. The workflow retains its signed-tag requirement. This is signature continuity against the repository policy, not independently established builder provenance. [U3–U4]

Npm registry signatures, npm provenance attestations and npm lifecycle scripts are **not applicable to this shipped component**: Habitat downloads the GitHub Go binary, not an npm package. Upstream's tracking-worker package and pnpm locks changed but are not installed into Habitat. No Linux provenance attestation was verified: the GitHub attestations lookup for the amd64 digest returned HTTP 404. The downloadable SIGNING-MANIFEST describes macOS signing/notarization only, and is not evidence that these Linux binaries are signed. Digests and the verified source tag must not be described as a source-to-binary attestation. [U3–U6, P2]

### Dependencies and licensing

The root licence remains MIT, byte-identical across tags. The module diff upgrades existing Google API/auth/pubsub, MCP, OpenTelemetry auto SDK and Go networking/crypto modules, and removes `golang.org/x/tools`; it adds no new module paths. Worker-only dependencies are separate from the shipped executable. [U3]

More strongly, the product's notice generator was run in disposable scratch against **both actual candidate binaries**. It passed, establishing equal embedded module graphs across architectures and successful module downloads/checksum-database verification. After normalizing version labels, all **70 notice sections** have identical titles and licence bodies to the checked-in 0.48.0 notice, including the Go runtime licence. Thus no new bundled licence text or redistribution obligation was identified. The notice header/module versions still change and must be regenerated for the bump. Licence-text comparison is not a vulnerability scan or legal certification. [P2; candidate notice-generation and section comparison]

## 2. Required bump work and proof

Change only the relevant packaging records; no behavioural implementation change is indicated:

1. In `runtime/profiles/integrations/artifact-lock.json`, replace both target downloads (filename, URL, SHA-256) and both gog tool records (version and archive). Keep target pairing, member, MIT declaration and notice mapping.
2. Regenerate `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES` with `scripts/go-binary-notices.py generate --out ... <amd64-gog> <arm64-gog>`. Run `check` against each binary. The existing notice intentionally fails on the changed embedded graph.
3. Raise gog to 0.48.2 in `internal/host/integrations_linux.go`, its expectations in `internal/host/integrations_linux_test.go`, and the pin/version-smoke assertions in `scripts/test-integrations-runtime.py`. These are mechanical accepted-version changes; the core `CoreAgentTools` table is unrelated.
4. Rebuild integrations for each target on a native builder. The builder regenerates artifact component/file inventories, digests and licence records. Regenerate the release manifest with the matching core and integrations archives; do not reuse old integrations bytes. Unchanged core inputs can reuse a previously qualified core through the documented cache flow.

No product npm `package-lock.json`, browser lock, Cargo lock/crate licence record, generated browser contract or Pi SDK fixture needs regeneration for gog. There is no carried gog source patch: the integrations builder copies upstream bytes and checks the Go notices. Leave the unrelated Microsoft scopes patch and core bridge patches unchanged. [P1–P2, P4]

Focused evidence for the bump:

- `python3 scripts/test-profile-runtime-build.py`: target selection and equal upstream versions across architecture locks.
- `./scripts/test-focused.sh --area go --go-package ./internal/host` and `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`: closure/accepted-version tests and Google connection, grant, renewal, disconnect, native-store and generated-skill regression coverage. Most connector tests use fake tools; they are not proof of Google's live behavior.
- `./scripts/build-profile-runtime.sh --target linux-amd64 integrations <fresh-absolute-output>` and separately with `--target linux-arm64`, each on its native architecture; `python3 scripts/test-integrations-runtime.py <output> <matching-core-runtime>` verifies archived bytes, notice closure and native executable versions.
- Generate and verify a release manifest with `cmd/runtime-release` as documented in `docs/operations.md`, using the corresponding target core. This proves packaging closure, not real provider consent.
- In a disposable synthetic home, smoke the candidate's `--version`, `--help`, and `--no-input --json auth list`; exercise the product's credentials/token import/list/export/remove contract without live credentials when qualifying the bump. Do not copy real tokens into tests.

No whole browser suite or live provider sign-in is justified solely by this binary refresh. Native amd64 execution and full integrations builds were **not** performed in this research; they remain required build qualification, not evidence already obtained. [P2–P4]

## 3. Product features reached

- `internal/daemon/integrations/google_linux.go`: Google connector discovery, native gog command environment/home, grant reading, app-credential/token import, token export for renewal/revocation, and the agent skill directing Gmail, Calendar, Contacts, Drive, Sheets, Docs and Slides commands.
- `internal/daemon/integrations/google_files_linux.go`: account discovery from gog's native keyring filenames; unchanged upstream store contract.
- `internal/daemon/integrations/google_folders_linux.go` and the Google level flows: Drive sync selection and authorization depend on the imported native grant. Ordinary files still sync through rclone, which this bump does not change; shortcut/native document access stays online through gog.
- `internal/host/integrations_linux.go` and `scripts/integrations-runtime-build.py`: executable delivery, exact-version closure and licence inventory.

Users receive safer replies, more complete searches/calendar pages and corrected native document command output through the existing agent CLI path. The browser does not parse the changed Drive-label/comment/Sheets output directly. This does not add a Google MCP server, provider, or new browser control. [P2–P3]

## 4. New capabilities and conductor proposals

There is no new service family or mandatory product feature in this patch range; most changes correct existing workflows. Do not misattribute 0.48.0 features (IDs-only Gmail search, keyring service-account storage, watch environment tokens) to this update. [U2–U3]

Two optional follow-ups, separate from the bump:

- Add a focused Google workflow recipe for downloading/exporting Drive shortcut targets through gog. The native command now handles the target correctly; the product should keep shortcuts excluded from rclone's ordinary-file mirror and test the recipe with synthetic examples rather than alter sync semantics.
- If offering managed Gmail auto-reply/watch workflows later, use the fixed alias-discovery and complete-history behavior, but first design explicit user consent, send permissions, lifecycle ownership and retry/duplicate handling. Nothing in this release authorizes an unattended mail sender or background watcher by default.

These are proposals, not filed issues or part of the mechanical pin update. [U2–U3, P3]

## 5. Verdict and evidence limits

**Safe-to-bump:** both official target artifacts exist, their bytes match upstream digests, the source-tag signature verifies, native arm64 `--version` succeeds, the native dependency/licence closure is unchanged in kind, and the product's consumed auth/store interface is unchanged. No product adaptation or architectural decision was identified. Behavioural fixes should be communicated, but they do not require new product code beyond accepted-version records.

Performed: tag comparison and affected auth/retry/packaging contract inspection; latest-release/asset metadata lookup; both downloads and SHA-256 checks; ELF/build-info inspection; tag-signature verification; scratch notice generation for both targets; comparison of all notice sections; arm64 version execution. An amd64 execution attempt on the non-amd64 research host returned Exec format error, as expected; no amd64 runtime success is claimed. No upstream test suite, vulnerability scanner, real OAuth flow or complete runtime archive build ran. Research does not replace the focused packaging checks above.

Document checks passed: `python3 scripts/validate-project-view.py` (14 pages valid) and `git diff --check`. No pin, lock or implementation file is changed here.

## Source register

Upstream sources, inspected at the versions stated (URLs are literal references):

- **U1:** release metadata and latest-stable query: `https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.48.2`, `https://api.github.com/repos/openclaw/gogcli/releases/latest`; release page `https://github.com/openclaw/gogcli/releases/tag/v0.48.2`.
- **U2:** versioned changelog: `https://github.com/openclaw/gogcli/blob/v0.48.2/CHANGELOG.md` (0.48.1 and 0.48.2 sections).
- **U3:** full comparison: `https://github.com/openclaw/gogcli/compare/v0.48.0...v0.48.2`; inspected local git diff, especially `go.mod`, `go.sum`, `internal/googleapi/transport.go`, `internal/googleapi/retry_constants.go`, `internal/googleauth/reauth.go` and changed command implementations/tests.
- **U4:** tag contents: `https://github.com/openclaw/gogcli/tree/v0.48.2`; specifically `.goreleaser.yaml`, `.github/workflows/release-unified.yml`, `.github/release-allowed-signers`, `LICENSE`, `go.mod`.
- **U5:** asset metadata for both versions: `https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.48.0` and U1; candidate download base `https://github.com/openclaw/gogcli/releases/download/v0.48.2/` (Linux tarballs, `checksums.txt`, `ASSET-INVENTORY.json`, `SIGNING-MANIFEST.json`).
- **U6:** attestation lookup: `https://api.github.com/repos/openclaw/gogcli/attestations/sha256:c7b36811552604714006891a5856feb8cfb98b580e9a5eec1888b554acc5cba1` (HTTP 404; no attestation verification claim).

Product sources at the assessed revision:

- **P1:** `runtime/core/artifact-lock.json`; `runtime/profiles/integrations/artifact-lock.json`; `runtime/core/AGENTS.md`; `runtime/profiles/AGENTS.md`.
- **P2:** `scripts/go-binary-notices.py`; `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES`; `scripts/integrations-runtime-build.py`; `scripts/build-profile-runtime.sh`; `scripts/test-integrations-runtime.py`.
- **P3:** `internal/daemon/integrations/google_linux.go`, `google_files_linux.go`, `google_folders_linux.go`, `google_linux_test.go`, `google_level_linux_test.go`, `grant_linux_test.go` in the same directory.
- **P4:** `internal/host/integrations_linux.go`; `internal/host/integrations_linux_test.go`; `scripts/test-profile-runtime-build.py`; `TESTING.md`; `docs/operations.md`, “Build and verify runtime archives”.
