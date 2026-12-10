Verdict: safe-to-bump

# glab 1.130.0 → 1.138.0

Assessed 2026-12-10 against product revision `142336fabd29606230506c909d00d713beb25aee`. This is a mechanical integrations-runtime update, including notices and version assertions, not a feature integration. The candidate's native shared-login tests pass on amd64; both target archives download and match upstream checksums. No required product adaptation was identified. Full rebuilt-archive qualification and native arm64 execution remain bump-time checks, not results claimed here.

## 1. Installability and upstream changes

### Release identity and supply chain

The GitLab releases API lists **v1.138.0 as the newest release** at inspection, published **2026-12-09 20:32:55 UTC**, roughly one day old. It points to commit `5babdc6deb03fa7233f6ca7a59f3f1219d969de7`, is not upcoming, and provides official generic-package downloads for both targets. There was no superseding release in the returned list. This is a young release, not evidence of a long regression-free soak. [U1, U2]

The repository/module remains `gitlab.com/gitlab-org/cli`; release artifacts still come from that project's GitLab package registry. The source comparison includes CODEOWNERS and contributor-process changes, but no repository/module relocation. This is continuity evidence, not independent verification of every maintainer's identity. The release API includes a GitLab release-evidence record; neither the listed assets nor the Linux GoReleaser configuration provides a separately verified Linux artifact signature or SLSA/Sigstore attestation. HTTPS downloads plus matching upstream checksums are the evidence obtained here; a checksum from the same release is not an independent publisher signature. [U1–U4]

**npm signatures, npm provenance, Node engines and npm lifecycle scripts are not applicable to glab's shipped artifact.** Open Habitat extracts an official Go executable rather than installing an npm package. Source tooling has npm dependencies, but those are not installed into the glab runtime. The Go source directive stays `go 1.27.0`; candidate binaries report `go1.27.4`. Both inspected ELF binaries are statically linked, matching upstream `CGO_ENABLED=0`. There are no Node native modules or recipient-side Go compiler requirements. The product's actual Node pin is **22.23.5** in `runtime/core/artifact-lock.json`, not the older version mentioned in parts of testing documentation; glab does not depend on either. [U3, U4; product artifact lock and `scripts/integrations-runtime-build.py`]

### Compatibility-relevant changes across all eight releases

The release notes and extracted source comparison show these changes worth knowing, rather than assuming a minor version preserves every CLI behavior: [U2, U3]

- **1.131 removes experimental `glab mcp`.** Open Habitat does not register it or call it, so no product MCP adapter must change.
- **1.133 disallows repository-local settings from selecting executable programs** (editor, browser, pager and managed binary paths). The corresponding global settings remain available. This is security hardening of user CLI behavior, not a change to Habitat's credential adapter.
- **1.136 expands self-managed/Dedicated OAuth defaults; 1.137 treats piped stdin as noninteractive during login.** A new `oauth2_issuing_client_id` records the OAuth application's identity. Habitat uses PAT-backed native host entries and deliberately does not adopt OAuth entries; its noninteractive token-login interoperability test passes unchanged.
- `token rotate --self` now persists the rotated token. Habitat rereads the native configuration rather than maintaining a second token store.
- Debug HTTP output redacts response tokens, post-upgrade banners avoid nonterminal/CI output, API 429 errors include retry guidance, and the GitLab API client moves from v3.46.1 to v3.63.0. Upstream issue-list JSON now includes `lock_version`; Habitat's project listing uses its own fixed HTTP reads rather than parsing this CLI output.
- **1.135 adds a Minder setup offer for governed projects; 1.138 adds daily stale-skill notices to coding agents.** These can produce stderr notices and background checks during user CLI use. The skill check can fetch installed remote skills' current definitions; it does not install updates. Minder setup asks for consent; the agent-facing offer asks the agent to have the person run setup, rather than automatically installing recording hooks. `GLAB_NO_MINDER_PROMPT` and `GLAB_NOTIFY_SKILL_UPDATES` control these respective behaviors. No automatic Habitat policy override or hook installation belongs in this bump. [U5, U6]

The source comparison of `internal/config/config.go`, `host_config.go` and `schema.go` retains the native config location, token/keyring separation and config-lock/write model used by `internal/nativegitlab`. The added schema keys do not force a migration of PAT records. The API compare response contained 748 file records with `compare_timeout=false`, but some bodies were omitted; therefore both complete tagged source archives were downloaded for the config, build, dependency and licence comparisons rather than treating empty API diffs as unchanged files. [U3]

### Dependencies and licensing

The top-level MIT `LICENSE` is byte-identical between tags. A scratch-only run of the repository's `scripts/go-binary-notices.py` generator succeeded against **both candidate binaries together**: their embedded module inventories agree, and the generator downloaded the toolchain/main/dependency modules through the Go proxy, checked module sums against the checksum database and the release's `go.sum`, and collected licence texts. This verifies the generator's redistribution inputs, not binary reproducibility. [U3, U7; `scripts/go-binary-notices.py`]

New module paths in `go.mod` include `github.com/ProtonMail/go-crypto`, `github.com/cloudflare/circl`, `github.com/bits-and-blooms/bitset`, `charm.land/tone`, and `github.com/srwiley/{oksvg,rasterx}`. TOML becomes a direct dependency; the MCP SDK and associated dependencies disappear. Crypto additions accompany RPM signing-key verification; the visual dependencies accompany terminal-library updates. The new collected licence texts are BSD-family licences and Apache-2.0 plus notices; no new restrictive licence text was identified in the generated comparison. Existing bundled licence obligations remain—glab's MIT licence does not relicense its dependencies. The inventory also collects a changed `license_templates_test.go` because of its filename; that is source text, not a new licence. Regenerate the complete notices rather than copying the old file or blanket-labelling all dependencies MIT. [U3, U7; generated-notice comparison]

### Both archive targets

Measured sizes in bytes from the official downloaded tarballs and `bin/glab` members: [U1, U8]

| Target | Old archive | New archive | Old executable | New executable |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 20,206,088 | 21,494,921 | 56,279,200 | 58,982,560 |
| linux-arm64 | 18,484,645 | 19,658,002 | 52,560,032 | 54,853,792 |

These are glab-only sizes, not the final integrations archive's size. Each target has its own official artifact and static ELF architecture; there is no cross-target fallback. Candidate SHA-256 values independently calculated locally matched `checksums.txt`:

```text
amd64  e05114f037d4d93a80003c410473c271421808c2939163d490fc30d4107d9971
arm64  568c4b073c3d5c3740e03652e54fdd879424108571c5d4b91313ad1ca2143f93
```

The downloaded tarballs are extracted, not run as installers. Optional commands such as Minder, Duo/Orbit or registry login can download other binaries or configure tools when explicitly used; those bytes are not silently part of Habitat's locked glab archive. In particular, do not treat availability of `glab minder` as qualification of its separately downloaded endpoint agent. [U4–U6]

## 2. Mechanical bump and proof

Update these inputs together:

1. `runtime/profiles/integrations/artifact-lock.json`: both download filenames, URLs and SHA-256 values; both glab tool versions and archive references. Preserve `bin/glab`, target mapping and notice references.
2. Regenerate `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES` using `scripts/go-binary-notices.py generate --out … AMD64_BINARY ARM64_BINARY`; run its `check` on each binary. The scratch generation already succeeded, but no generated file is changed by this research.
3. Raise glab's accepted version in `internal/host/integrations_linux.go`, corresponding fixtures in `internal/host/integrations_linux_test.go`, and version assertions in `scripts/test-integrations-runtime.py`.
4. Rebuild integrations for **each native target**, yielding fresh component/file hashes, licence inventory, `artifact.json`, archive bytes and the release manifest/digest. Do not reuse the previous integrations archive.

There is **no glab source patch to port**: `scripts/integrations-runtime-build.py` extracts the locked binary and verifies its notices. No glab change is required in core/profile npm `package-lock.json`, product `go.mod`/`go.sum`, Cargo crate records, Chromium `browser-lock.json`, or browser lockfiles. Those belong to other components. The profile's generic `NOTICE` contains no glab version assertion. [Product files named above; `scripts/build-profile-runtime.sh`; `docs/operations.md`, “Build and verify runtime archives”]

Focused bump checks:

- `python3 scripts/test-profile-runtime-build.py` for lock/target and notice validation.
- Focused Go checks for `./internal/nativegitlab`, `./internal/daemon/integrations`, and `./internal/host` through `scripts/test-focused.sh`; include `TestIntegrationsClosurePinsTools` and release-closure tests.
- `scripts/test-glab-interop.sh` against the **new archive's** binary on both architectures: native PAT connect/read, glab's own config write, glab login adoption, duplicate-host refusal and disconnect behavior.
- `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT` for both targets, with the builder's integration runtime smoke checks; assemble the matching core/integrations manifest and run `runtime-release verify` with its approved digest. This proves archive closure, not live-provider behavior or distinct-UID isolation.

Follow `TESTING.md` and the builder's actual argument parsing when invoking these. No whole browser suite is needed just to qualify unchanged browser code; integrated release gating remains separate.

## 3. Product features touched

- **GitLab connection availability and packaged CLI:** `internal/host/integrations_linux.go` and the integrations artifact lock.
- **Shared native GitLab login, PAT validation and host-scoped credential helper:** `internal/nativegitlab/{store_linux.go,logins.go,client.go}` and its native Git configuration/helper implementation. The store remains authoritative; OAuth/keyring-only records are not borrowed.
- **Connection UI backend, project catalog and disconnect:** `internal/daemon/integrations/gitlab_linux.go` and `disconnect_linux.go`.
- **Clone/fetch and handoff:** `internal/daemon/gitlab_clone_linux.go`, `forges_linux.go`, and `handoff_linux.go`. These use Habitat's native adapter and Git flow, not new glab MR/issue JSON fields.
- **Agent/terminal use of `glab`:** users gain upstream commands through the runtime tool PATH; new stderr notices can be visible in CLI output. No browser contract or new GUI feature follows merely from raising the pin.

## 4. Capabilities to consider separately

These are optional conductor proposals, not changes necessary for the bump. Upstream additions are documented in the intervening releases. [U2]

| Capability | What product support would require |
| --- | --- |
| Richer issue/MR operations: note editing, merge scheduling, selective autofill, skip-CI | Agent guidance can use native commands immediately. A GUI needs explicit write actions, authorization/confirmation semantics, contract/schema and UI work, and failure-path tests. |
| Pipeline watching, job tracing and manual-job failure policy | A first-class view needs bounded streaming/cancellation, per-account credential routing and typed pipeline states; do not infer it from executable availability. |
| Sigstore attestation verification on other GitLab instances | An opt-in artifact workflow with explicit expected issuer/identity and trust-policy UX; not an automatic claim that glab's own Linux release was attested. |
| Registry authentication for Go/apt/dnf and CI ID-token exchange | Credential destinations, token refresh/timer ownership and package-manager side effects must be designed separately. Do not configure host package managers during a pin bump. |
| Minder governance/audit hooks and policy snapshots | A separate architecture/privacy decision about transcript/tool-output egress, explicit user consent, supported agents and per-user process ownership. Do not install hooks, start recording, or download the endpoint agent as part of this update. |

## 5. Evidence and limits

Executed during research:

- Downloaded both tags' source archives and both target binaries; inspected release metadata, release notes, targeted source diffs, ELF architecture/static linkage and embedded Go metadata.
- Matched both candidate archive hashes to upstream checksums.
- Generated candidate notices in scratch for both target executables successfully; compared collected licence sections to the current checked-in inventory.
- Built the repository's `internal/nativegitlab` test binary and ran `^TestShippedGlab` with `OH_GLAB_BINARY` pointing at the verified amd64 candidate, under a disposable synthetic home: **both tests passed**. The logged HTTP 401 is the expected post-disconnect refusal.
- `glab --version` returned `1.138.0 (5babdc6de)`.
- Documentation validation: `python3 scripts/validate-project-view.py` passed (15 pages); `git diff --check` passed.

Not performed: native arm64 execution, complete integrations archive builds, live GitLab/OAuth qualification, reproducible-build comparison or independent artifact-signature verification. These limits do not identify a required product behavior change; they delimit what the mechanical bump must still prove.

## Sources

All upstream URLs were inspected on 2026-12-10; tag-specific paths identify the reviewed version.

- **U1:** [Candidate release metadata and artifact links](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.138.0).
- **U2:** [Release list, including 1.131.0–1.138.0 notes](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=12).
- **U3:** [Tag comparison](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.138.0), supplemented with full [old](https://gitlab.com/gitlab-org/cli/-/archive/v1.130.0/cli-v1.130.0.tar.gz) and [candidate](https://gitlab.com/gitlab-org/cli/-/archive/v1.138.0/cli-v1.138.0.tar.gz) source archives, particularly `go.mod`, `LICENSE`, `internal/config/` and `internal/commands/`.
- **U4:** [Candidate GoReleaser configuration](https://gitlab.com/gitlab-org/cli/-/blob/v1.138.0/.goreleaser.yml).
- **U5:** [Skill update implementation](https://gitlab.com/gitlab-org/cli/-/blob/v1.138.0/internal/commands/update/skill_updates.go) and [update cadence](https://gitlab.com/gitlab-org/cli/-/blob/v1.138.0/internal/commands/update/check_update.go).
- **U6:** [Minder setup offer and consent handling](https://gitlab.com/gitlab-org/cli/-/blob/v1.138.0/internal/commands/govern/setupprompt/setupprompt.go) and [configuration schema](https://gitlab.com/gitlab-org/cli/-/blob/v1.138.0/internal/config/schema.go).
- **U7:** [Candidate Go module](https://proxy.golang.org/gitlab.com/gitlab-org/cli/@v/v1.138.0.mod); module archives and their licence files verified by the repository's notice generator through the Go proxy/checksum database.
- **U8:** [Candidate upstream checksums](https://gitlab.com/gitlab-org/cli/-/releases/v1.138.0/downloads/checksums.txt); binary URLs are the per-target assets in U1. Old artifacts use the corresponding v1.130.0 release path.
