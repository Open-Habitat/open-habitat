Verdict: needs-work

# gog 0.48.0 → 0.49.0

Checked 2026-12-10 against product commit `02055d2f6c37324be3fb486aa44d098dc16b7fe5` and upstream tag commit `df570bf4b7546c7b55c05657d77cedf1df12aab0`.

**Recommendation:** the binaries appear mechanically suitable, but do not automatically approve this as a routine bump. Upstream now warns that its agent-driven REST access cannot continue under Google's announced AI-tools rules. Open Habitat explicitly instructs agents to use this access path. The conductor should decide whether to approve an interim update while separately planning Google-supported access. This is not a new binary regression, nor does retaining 0.48.0 solve the underlying issue. [U1–U4, P3]

## 1. Installability and supply chain

### Compatibility

- This is a standalone Go executable, not an npm package. Both downloaded Linux executables are statically linked ELF files, with `CGO_ENABLED=0`; neither needs Node, a native npm module, a compiler or an install-time downloader. The product's actual Node pin is **22.23.5** (`runtime/core/artifact-lock.json`), independent of gog. Upstream's tracking-worker Node/pnpm updates are not part of this binary installation. [U5, U6, P1, E1]
- Source minimum stays Go 1.26.0; the selected toolchain moves from 1.27.3 to 1.27.4. The candidate binaries embed Go 1.27.4 and an unmodified checkout at the tag commit. The intervening 0.48.1 changelog associates this toolchain update with GO-2026-6859; this report did not independently reproduce that vulnerability. [U1, U5, E1]
- No removed Habitat-facing command or native keyring-format migration was found in the tag diff. Habitat uses `--home`, `--no-input`, `--json`, account selection, credentials set, token import/export, `auth list` and small service probes. Upstream's token-store/credential-command implementations are not changed in this range. Its new consent-recovery switch and personal setup guidance concern gog's own login flow; Habitat performs its own OAuth exchange and imports the grant. [U7, P3]
- There are observable fixes, not just additions: retries now coordinate concurrent rate-limit waits with a two-minute budget; empty result lists become arrays in several commands; contact searches cap results at 30; reply-all excludes send-as aliases; malformed Calendar requests are rejected; Drive shortcuts download their targets. None requires changing a Habitat parser found here: service probes use exit status, while the grant reader consumes `auth list`. Existing caller deadlines still need regression coverage with the new retry transport. [U1, U7, P3]

### Licence and dependency closure

The upstream MIT `LICENSE`, GoReleaser configuration and release workflow are unchanged between the tags. The module path remains `github.com/openclaw/gogcli`. Both releases have the same automation publisher; the repository API reports neither archived nor disabled. These observations do not prove that repository membership or credentials have never changed. [U5–U8]

The Go dependency update is substantial enough to require regenerated notices: examples include `filippo.io/age` 1.3.2 → 1.4.0, `jose2go` 1.11.0 → 1.13.0, `mcp-go` 1.5.0 → 1.7.0 and `google.golang.org/api` 0.311.0 → 0.317.0, plus Google clients, networking, crypto and telemetry dependencies. No new module path is added in `go.mod`; `golang.org/x/tools` leaves the explicit indirect list. Backup code explicitly preserves X25519 identities despite the age update. [U5, U7]

**Bundled licence check actually performed:** generated a candidate notice in disposable scratch from *both* downloaded binaries using `scripts/go-binary-notices.py`. Generation succeeded, including module checksum-database verification and identical module blocks across architectures. Compared all generated licence sections against the checked-in 0.48.0 notice, normalizing only heading version numbers: no added/removed sections and no changed licence bodies. Thus no bundled licence-text change was detected; the notice's toolchain/module-version/hash record nevertheless changes and must be regenerated for the bump. This is an inspection of distributed licence files, not a legal opinion. [P2, E2]

### Authenticity, age and availability

At the check, GitHub's latest-release API still returns 0.49.0, stable and non-draft, published **2026-12-09 18:23:06 UTC**: approximately one day old. Both official Linux assets downloaded successfully. Their measured SHA-256 values match GitHub's asset digests and the release checksum file. The tag page displays verified tag/commit signatures. The unchanged workflow requires a signed tag and requests a non-Darwin reproducible rebuild, but delegates to a mutable `release-workflows` `@v1` reference. This research did not independently reproduce the builds or cryptographically verify the tag locally. [U6, U8, E1]

npm registry signatures and npm provenance are **not applicable** to this GitHub-binary input. No Linux provenance attestation was verified: GitHub's digest-specific attestation API returned HTTP 404 for both archive digests. The downloaded signing manifest covers macOS signing/notarization only, not Linux. A checksum authenticates against the selected release metadata, not against an independently verified builder identity. No new install script is run by Habitat: its builder extracts the selected executable and inventories it. [U6, U8, U9, P2, E3]

### Both archive targets

Measured release download and extracted executable sizes (bytes): [U6, E1]

| Target | 0.48.0 tar.gz | 0.49.0 tar.gz | Download delta | 0.48.0 executable | 0.49.0 executable |
| --- | ---: | ---: | ---: | ---: | ---: |
| linux-amd64 | 15,018,627 | 15,100,438 | +81,811 | 45,244,576 | 45,437,088 |
| linux-arm64 | 13,522,612 | 13,595,155 | +72,543 | 41,484,448 | 41,615,520 |

Candidate archive SHA-256:

```text
linux-amd64 f9e382a102ea6e0a4d5138b1f756768f9bc8b08e7d9fd84e22915cbd70ab5244
linux-arm64 200c935e4d9fdc52106d7e29cdd0a845cfe27a15815cb6a47d9470a204487105
```

Each target retains its own upstream download and `./gog` member; no architecture fallback is needed. The installed binary grows by 192,512 bytes on amd64 and 131,072 on arm64, plus regenerated notices. These are not measurements of the final compressed integrations archive. Native amd64 `--version` and an empty disposable-home `--json auth list` passed; arm64 was inspected, not executed. [P1, E1–E2]

## 2. What a pin update must change and prove

If the conductor approves an interim bump, the mechanical changes are: [P1–P4]

1. In `runtime/profiles/integrations/artifact-lock.json`, update both download filenames/URLs/digests and both gog tool versions/archive references to 0.49.0. Keep targets and `./gog` membership intact.
2. Regenerate `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES` from **both** release binaries using `scripts/go-binary-notices.py generate --out … AMD64_GOG ARM64_GOG`; run `check` against each. No licence supplement change was needed in the scratch generation.
3. Update gog's accepted version in `internal/host/integrations_linux.go`, the version expectations in `internal/host/integrations_linux_test.go`, and both pin/version expectations in `scripts/test-integrations-runtime.py`.
4. Rebuild integrations for each architecture on a native builder; regenerate its component/file records, digests, notices inventory, `artifact.json` and the release manifest. Old integrations archive bytes cannot stand in for the new pin. Core may be reused only under the ordinary unchanged-input/closure rules.

**Not affected:** npm `package.json`/`package-lock.json`, browser locks, Rust tool locks and crate-licence records, Ubuntu requirements and Node pins. No gog source patch is carried. The integrations builder's Microsoft scope patch and the core bridge patches are unrelated and should not be churned. The top-level integrations `NOTICE` need not change merely for this gog version; its generated gog-specific notice does. [P1–P2]

Focused evidence for the implementation (not claimed as run here): [P4]

- `python3 scripts/test-profile-runtime-build.py`: target/version consistency, inventory/refusal and notice binding.
- `./scripts/build-profile-runtime.sh --target linux-amd64 integrations NEW_OUTPUT` and the corresponding native arm64 build; then `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` on each target.
- `./scripts/test-focused.sh --area go --go-package ./internal/host` for the accepted integration closure and tool publication; its relevant named tests are `TestIntegrationsClosure` and `TestMergeIntegrationTools`.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations` for Google grant, import/export, renewal/removal, account isolation and generated skill behavior. These tests use synthetic tools and do not establish native provider compatibility.
- Use the actual candidate in a disposable-home native credentials/token import → `auth list` → export smoke, with synthetic values and no live account; verify the file-keyring names Habitat reads. Native amd64 startup alone is not this test.
- Write/verify a manifest with the rebuilt archives through `cmd/runtime-release`, as documented in `docs/operations.md`. A passing archive check does not prove consent, real Google behavior or distinct-UID isolation.

## 3. Product features touched

- **Google connection, grant-derived access levels, health, renewal and disconnect:** `internal/daemon/integrations/google_linux.go` (`gogCommand`, `googleGrant`, login grant import and `googleExportRefresh`), with keyring discovery in `google_files_linux.go`. Service health invokes Gmail labels, Calendar calendars and Contacts list; Drive sync remains rclone-owned. [P3]
- **Agent access to Gmail, Calendar, Contacts, Drive and native Docs/Sheets/Slides:** the skill emitted by `google_linux.go` teaches direct gog CLI use. New commands and corrected output therefore reach agents without a web UI change. The expected skill is covered by `skill_full_linux_test.go` and `testdata/remote-mcp/full-skill.md`. [P3]
- **Runtime installation and upgrade acceptance:** `scripts/integrations-runtime-build.py`, `runtime/profiles/integrations/artifact-lock.json`, and `internal/host/integrations_linux.go` bind the shipped executable, notice and accepted version. This update changes no gateway/daemon authority or browser contract. [P1–P2]

## 4. New capabilities — proposals, not bump work

| Upstream capability | What Habitat would need |
| --- | --- |
| Gmail `search --newest` | Optional skill guidance when the user asks for most recent matching mail; no new daemon API. Keep it opt-in rather than silently redefining all searches. |
| Calendar labels; Docs dropdown listing/insertion | Existing CLI access can discover these with help. Product-level guidance/examples and synthetic usage checks would make them easier to find; do not broaden OAuth scopes automatically. |
| Repeated Contacts phone/email values | Explain full-list replacement and explicit clearing in any future guided contact editor; native CLI usage is already available. |
| Bounded MCP Drive downloads/exports | A separate integration design: Habitat currently teaches the CLI, not a gog MCP server. Supporting this needs per-person process ownership, explicit tool selection, artifact expiry/size policy and a bridge to file offers. It is not Google's own MCP and does not resolve Google's access-policy question. |
| Consent recovery and personal OAuth setup helpers | Evaluate whether analogous recovery guidance is useful in Habitat's existing OAuth flow. Merely upgrading gog does not apply its `auth add` option to Habitat's separately constructed consent URL. |

Sources: upstream command changes and MCP documentation [U7, U10]; Habitat's current integration path [P3]. Prioritize the access-path decision below before adding investment in new gog-specific surfaces.

## 5. Why this is `needs-work`, not an automatic bump

The new upstream README says continued agent-driven REST use is incompatible with Google's announced rules and threatens maintainability. Google's addendum itself requires Google MCP for AI-driven access and covers harnesses and CLI access points. Its official rollout page dates enforcement to **February 1, 2027**, while also stating an **internal-agentic-use exception** not expressed in the addendum text retrieved here. Do not copy upstream's broad warning as a settled interpretation for every installation, and do not assume that exception covers a distributed multi-user product. [U2–U4]

**Conductor decision requested:** approve 0.49.0 only as an explicit interim maintenance update with a separate supported-Google-access plan, or defer it while deciding that plan. The decision should establish applicable deployment categories and evaluate Google's supported CLI/MCP path against Habitat's per-user credentials, least-privilege grants and permission controls. This report does not select a replacement or authorize a migration. The concern also applies to the current pin; it is not evidence that 0.49.0 is malicious, yanked, unusable today or under a changed open-source licence. [U2–U5, P3]

## Sources and evidence

### Upstream primary sources

- **U1:** [Tagged changelog, including intervening 0.48.1–0.48.3 releases](https://github.com/openclaw/gogcli/blob/v0.49.0/CHANGELOG.md).
- **U2:** [Tagged README: Google's AI agent rules](https://github.com/openclaw/gogcli/blob/v0.49.0/README.md).
- **U3:** [Google Workspace AI Tools Addendum](https://workspace.google.com/terms/ai-tools/), retrieved 2026-12-10; last-modified text November 24, 2026.
- **U4:** [Google's usage-tier rollout and MCP enforcement dates](https://developers.google.com/workspace/guides/quota-usage-tiers), retrieved 2026-12-10.
- **U5:** [Candidate go.mod](https://github.com/openclaw/gogcli/blob/v0.49.0/go.mod), [MIT licence](https://github.com/openclaw/gogcli/blob/v0.49.0/LICENSE), and [GoReleaser configuration](https://github.com/openclaw/gogcli/blob/v0.49.0/.goreleaser.yaml).
- **U6:** [0.49.0 release and official assets](https://github.com/openclaw/gogcli/releases/tag/v0.49.0), [release metadata](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.49.0), [prior release](https://github.com/openclaw/gogcli/releases/tag/v0.48.0).
- **U7:** [Full tag comparison](https://github.com/openclaw/gogcli/compare/v0.48.0...v0.49.0): inspected via API and a two-tag source checkout; 33 commits and 180 changed files, not merely the latest release-note bullets.
- **U8:** [Tagged release workflow](https://github.com/openclaw/gogcli/blob/v0.49.0/.github/workflows/release-unified.yml), [repository metadata](https://api.github.com/repos/openclaw/gogcli), [latest release metadata](https://api.github.com/repos/openclaw/gogcli/releases/latest).
- **U9:** `SIGNING-MANIFEST.json`, `ASSET-INVENTORY.json` and `checksums.txt`, downloaded from the 0.49.0 release assets in U6.
- **U10:** [Tagged MCP documentation](https://github.com/openclaw/gogcli/blob/v0.49.0/docs/mcp.md) and command implementations under [internal/cmd](https://github.com/openclaw/gogcli/tree/v0.49.0/internal/cmd).

### Product sources

- **P1:** `runtime/profiles/integrations/artifact-lock.json`, `runtime/core/artifact-lock.json`, `runtime/profiles/AGENTS.md`.
- **P2:** `scripts/go-binary-notices.py`, `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`, `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES`, `runtime/profiles/integrations/NOTICE`.
- **P3:** `internal/daemon/integrations/google_linux.go`, `google_files_linux.go`, Google/grant/skill tests in that directory; `internal/host/integrations_linux.go` and its tests.
- **P4:** `TESTING.md`, `docs/operations.md` (Build and verify runtime archives), `scripts/test-integrations-runtime.py`, `scripts/test-profile-runtime-build.py`.

### Checks performed and limits

- **E1:** Downloaded both tags' two Linux tarballs with bounded network calls; inspected SHA-256, tar members, `file`, `stat`, and `go version -m`. Candidate amd64 `--version` returned 0.49.0; empty synthetic-home `--no-input --json auth list` returned `{"accounts":[]}`. No actual Google access used.
- **E2:** Candidate notice generation succeeded for both binaries; normalized licence-body comparison against the committed notice found no differences. Generation ran in scratch without modifying product inputs.
- **E3:** Both Linux digest-specific GitHub attestation lookups returned 404; therefore provenance remains unverified, not asserted absent everywhere.
- Report validation: `python3 scripts/validate-project-view.py` passed (16 pages); `git diff --check` passed.
- Not run: native arm64 execution, complete runtime archive builds, product Go tests, live OAuth/API workflows or an independent reproducible build. This research changes only this report; implementation checks above remain required if the bump is approved.
