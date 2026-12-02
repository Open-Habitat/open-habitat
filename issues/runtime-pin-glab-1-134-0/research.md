Verdict: safe-to-bump

# glab 1.130.0 → 1.134.0

Assessed on 2026-12-02 against product revision `57b29028f`. This is a mechanical integrations-runtime update, including regenerated notices and the verifier's version expectations. No adaptation of Habitat's GitLab credential or repository contract was found. This is not a claim that glab has no user-visible changes, nor qualification of a rebuilt product archive.

## 1. Installability and upstream changes

### Release and compatibility

The canonical GitLab release API lists **v1.134.0**, published **2026-12-01 at 12:18:20 UTC**, as the newest release at inspection, with `upcoming_release: false`. Its commit is `589b73a5b7ab21689e28cf26176bd5a4b589df16`. It is approximately one day old: little downstream soak time, but neither a prerelease nor observed superseded/yanked. The intervening releases are 1.131.0 (November 17), 1.132.0 (November 24), and 1.133.0 (November 25). [U1–U5]

Important changes across the **whole** range:

- **Removed experimental `glab mcp`** in 1.131.0. User configurations invoking it must change. Habitat does not register that server or use it for its GitLab connector; its other MCP integrations are separate packages. Thus this removal does not require product adaptation. [U2; P1]
- Repository-local configuration can no longer select executable editor, browser or pager commands; these settings resolve globally instead. Invalid Git repositories no longer fall back to reading local configuration. These are deliberate hardening changes, not a change to the host-token store that Habitat uses. [U3–U4; U6]
- Token self-rotation now saves the rotated token; HTTP debugging redacts response tokens; OAuth client-ID checking was tightened; artifact extraction drops special mode bits. Habitat rereads native credentials and deliberately excludes OAuth entries, rather than caching tokens or implementing their refresh. [U2–U3; P2]
- `minder` gains a Linux externally managed binary path and additional session/policy features. Installing the glab tarball does **not** configure agent transcript uploads or install that companion. Treat invocation/setup of this optional feature separately from the bump. [U3, U5–U6]
- Other differences include relative list dates, more repository clone/list forms, MR flags and CI-status improvements, registry authentication, and dependency-firewall fixes. The earlier differently-named MR branch fix was reverted within 1.131.0; it is not an available feature to promise. [U2–U5]

The downloaded executables are **statically linked Go binaries**, not npm packages. Both embed Go **1.27.4**, `CGO_ENABLED=0`; upstream `go.mod` still requires Go **1.27.0** at both endpoints. No Node engine, native npm module, Python wheel or target-side Go installation is involved. The product currently pins Node **22.23.5** in `runtime/core/artifact-lock.json`; it need not change for glab. Git remains relevant for repository operations and is already supplied by the runtime's Ubuntu requirements. [U6–U7; P1]

### Licence and dependency closure

The upstream root MIT `LICENSE` is byte-identical between the two source archives. I generated candidate third-party notices **in scratch only**, using `scripts/go-binary-notices.py` against both downloaded binaries. Generation succeeded: their embedded module blocks agree, and the generator fetched the toolchain, main module and dependencies through the Go module proxy/checksum database, checking vendored dependency sums against the release's `go.sum`. The resulting notice passed the existing checker against **both** binaries. [U6–U7; P3]

The material new modules are `github.com/ProtonMail/go-crypto v1.5.2` and its `github.com/cloudflare/circl v1.6.3` dependency. Their retained licences are BSD-style three-clause texts; go-crypto also carries its patent grant. Their addition has a concrete source-level explanation: Artifact Registry RPM signing-key verification imports go-crypto's OpenPGP implementation in `internal/api/artifactregistry/keys.go`. No unexplained installer dependency was found. `go-toml/v2` changes from indirect to direct and rises from 2.2.4 to 2.4.3. The MCP SDK and associated JSON-schema/encoding dependencies disappear. [U6; generated notices via P3]

Other bumps include Bubble Tea 2.1.1→2.1.2, Lip Gloss 2.0.6→2.1.0, Docker CLI 29.9.2→29.10.0, GitLab client-go 3.46.1→3.59.0, autoflow 0.1.13→0.1.18, Goldmark 2.1.13→2.1.16 and the Go x/* modules. Comparing regenerated notice sections with the current notices, normalizing module versions, found no changed licence terms for retained modules. The client-go `license_templates_test.go` text changes, but that is a source file collected by the generator's broad licence-file matching, not a licence change. Existing third-party obligations still apply; glab's MIT label is not a blanket licence for its dependencies. Regenerate and retain the complete notices rather than copying the old file. [U6; P3]

### Supply chain

- Distribution remains the canonical `gitlab-org/cli` project and its GitLab generic-package registry. Release links resolve to the versioned generic-package artifacts. I found no project relocation in the compared sources/metadata. This does not independently audit membership or maintainer credentials. [U1, U6]
- **npm registry signatures and npm provenance: not applicable** to this acquisition path. No npm lifecycle scripts run for glab. The product extracts `bin/glab`, verifies its hash and inventories its licence files. Upstream's GoReleaser build hooks are not target-side installation scripts. [U6; P1, P3]
- Both candidate tarball SHA-256 values match upstream `checksums.txt`. The release exposes a GitLab release-evidence record, but that is not proof of a Sigstore/SLSA build attestation. The returned release asset links contain no detached Linux signature or attestation bundle; none was cryptographically verified here. HTTPS plus reviewed/pinned archive and member digests remains the existing trust mechanism. Go checksum verification corroborates source-module identity, not binary reproducibility. [U1, U7]
- CI changed to restrict release/signing jobs to the canonical project and added release gating on unit/integration tests. These are positive configuration signals, not an assertion that this research independently verified every upstream pipeline result. [U2, U5–U6]

### Target artifacts

Both official artifacts were downloaded, hashed and inspected. Sizes are bytes, not estimates of the eventual complete integrations archive. [U7]

| Target | 1.130.0 tarball / executable | 1.134.0 tarball / executable | Candidate ELF |
| --- | ---: | ---: | --- |
| linux-amd64 | 20,206,088 / 56,279,200 | 20,600,462 / 57,012,384 | static x86-64 |
| linux-arm64 | 18,484,645 / 52,560,032 | 18,802,443 / 52,953,248 | static AArch64 |

Candidate archive digests:

```text
linux-amd64 cf27589ab886285a89666d7e58dbd602ece1b54a0d98d99fad1b6b080aa4fa86
linux-arm64 6947614392e2046ea25578bbe1c34ed1b4bd0a63ba7ad20b9a3e5a0759b8b403
```

Candidate `bin/glab` digests (separate lock fields, not archive hashes):

```text
linux-amd64 0e187de2ba80c05a1de9b9c3746ac555098a12773eeb266c5e8062925506c42b
linux-arm64 3ac296d92cd867bdf3d39f107445e6ad6a631a9f04c4c75327383a7ac7c986e5
```

## 2. Bump work and focused proof

The subsequent bump should change only the relevant packaging records and expectations: [P1, P3–P5]

1. In `runtime/profiles/integrations/artifact-lock.json`, update **both** target downloads (versioned filename, URL, SHA-256) and both glab tool records (version, archive name, executable SHA-256). Preserve `member: bin/glab` and the licence/notices declarations.
2. Regenerate `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES` using `scripts/go-binary-notices.py generate --out <notice> <amd64-bin> <arm64-bin>`. The research proved generation and matching in scratch; it did not alter the checked-in record.
3. Raise glab's exact accepted version in `internal/host/integrations_linux.go` and its corresponding fixture expectations in `internal/host/integrations_linux_test.go`. This is a version assertion, not a behavioural change.
4. Rebuild integrations archives for each native target, regenerating component/file/licence inventories, `artifact.json`, archive digests and the release manifest. Verify the complete release closure with `cmd/runtime-release` as described in `docs/operations.md`.
5. **Do not regenerate unrelated records:** core/integrations npm `package-lock.json`, browser lock, web lock, Rust crate/licence records and core tool constants are unchanged. No glab source patch is carried: the builder ships the official executable. The unrelated bridge and Microsoft scopes patches remain untouched.

Checks for the bump:

- `python3 scripts/test-profile-runtime-build.py` and `python3 scripts/test-integrations-runtime.py`: target/lock/inventory and integrations build invariants.
- `scripts/go-binary-notices.py check <notice> <binary>` for each target: exact embedded module coverage.
- `scripts/test-glab-interop.sh <verified-native-glab>` on each architecture: Habitat-written PAT usable by glab, glab-created login discoverable by Habitat, replacement/logout semantics. Also run `go test ./internal/nativegitlab`.
- Focused Go tests for `internal/host` (including `TestIntegrationsClosurePinsTools`, `TestOnlyInstallationTargetsRequireIntegrationTools` and release closure/platform tests), `internal/daemon/integrations`, and GitLab cases in `internal/daemon` and `internal/cli` through the repository's focused runner where fixture prerequisites are needed.
- `scripts/build-profile-runtime.sh integrations <new-output> --target linux-amd64` and the arm64 equivalent on native builders, followed by full manifest closure verification. A successful native executable test is not a successful integrations archive build. [P4–P5]

### Evidence actually obtained

At product revision `57b29028f`, both artifact checksums and ELF architectures matched, shared notices generation/checking succeeded, and the **entire nativegitlab test binary passed on Linux arm64 with the candidate glab**, including both `TestShippedGlab*` interoperability cases. It ran with synthetic state and the package directory as its working directory. Earlier invocations exposed test-launch mistakes (wrong working directory for fixtures, then amd64 executable on arm64); the corrected native run passed. No amd64 execution, native Ubuntu archive builds, whole-product gate or live GitLab service acceptance is claimed. [P2, P4; U7]

Report-only validation: `python3 scripts/validate-project-view.py` passed (14 pages); `git diff --check` passed. No pin, lock, issue metadata or product code was changed.

## 3. Product features touched

- **GitLab connection discovery, PAT connect/replace/disconnect and shared native login:** `internal/nativegitlab/{store_linux.go,logins.go,lifecycle_linux.go}` and `internal/daemon/integrations/gitlab_linux.go`. The shared `config.yml`, path precedence, locking and token interpretation are the important compatibility boundary. Upstream auth implementation files were unchanged across these tags (one login test changed); global config changes are described above. [P2; U6]
- **GitLab repository catalog and clone:** `internal/nativegitlab/projects.go`, `internal/daemon/gitlab_clone_linux.go`; credential delivery to Git is `internal/cli/gitlab_linux.go` plus `internal/nativegitlab/{credential.go,origin.go}`. The product uses its own native adapter/API client and path-aware helper, not glab's textual repository-list output. [P2]
- **Agent/terminal glab commands and release acceptance:** the integrations profile's `runtime/bin/glab` and `internal/host/integrations_linux.go`. Native CLI users gain the upstream command changes; the browser does not automatically gain matching controls. [P1, P5]

## 4. New capability proposals — not bump scope

These are optional conductor proposals, not required implementation or newly scheduled work:

- **Artifact Registry authentication for package workflows:** glab now supports APT/DNF login, signing-key verification, an APT refresh timer recipe and CI ID-token exchange with job-token fallback. A Habitat UI would need explicit user-owned registry configuration, secret handling and a decision about any system-level package-manager/timer writes; shipping glab alone must not enable these. [U5–U6]
- **Richer GitLab work assistance:** relative-date filters, paginated listings, leaf-group/configured-host clone forms, MR selective fill/skip-CI and CI job-script extraction can already be used through the CLI. Browser support would require deliberate API/contract/UI additions and server-version/error-path tests; no reason to couple that work to the pin. [U3–U5]
- **Self-managed attestation verification:** upstream can verify Sigstore attestations from other GitLab instances. Exposing verified-download UX would need explicit trust-root/issuer policy, external verifier dependency qualification and clear failure reporting. This does not attest glab's own release automatically. [U2, U4]
- **Minder/session policy integrations:** require a separate consent and architecture decision about transcript egress, additional binary acquisition, licences, hooks and per-user isolation. Do not silently install hooks or upload sessions as part of this update. [U3, U5–U6]

## 5. Verdict rationale

**Safe to bump mechanically.** The current product integration still works with the released native arm64 executable; both target artifacts and a regenerated module/licence inventory are available. The removed MCP command and config hardening do not require changes to Habitat's supported GitLab path. No licence migration, unexplained dependency or changed native credential contract was found. The ordinary bump checks above must still prove the final checked-in records and rebuilt archives; the new optional features are explicitly excluded.

## Sources

Upstream sources retrieved on 2026-12-02; source comparison used both complete tag archives, with focused inspection of `go.mod`, licence, config/auth, registry and release-build paths.

- **U1:** [canonical releases API](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=5), [candidate release metadata and registry asset links](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.134.0).
- **U2:** [1.131.0 release notes](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.131.0).
- **U3:** [1.132.0 release notes](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.132.0).
- **U4:** [1.133.0 release notes](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.133.0).
- **U5:** [1.134.0 release](https://gitlab.com/gitlab-org/cli/-/releases/v1.134.0), with machine-readable notes in U1.
- **U6:** [1.130.0 source](https://gitlab.com/gitlab-org/cli/-/archive/v1.130.0/cli-v1.130.0.tar.gz), [1.134.0 source](https://gitlab.com/gitlab-org/cli/-/archive/v1.134.0/cli-v1.134.0.tar.gz), [upstream comparison](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.134.0). Module licences were obtained from the versions named by these sources through the checksum-verifying generator, not inferred from the root MIT licence.
- **U7:** [candidate checksums](https://gitlab.com/gitlab-org/cli/-/releases/v1.134.0/downloads/checksums.txt), [amd64 archive](https://gitlab.com/gitlab-org/cli/-/releases/v1.134.0/downloads/glab_1.134.0_linux_amd64.tar.gz), [arm64 archive](https://gitlab.com/gitlab-org/cli/-/releases/v1.134.0/downloads/glab_1.134.0_linux_arm64.tar.gz). Baseline sizes measured from the corresponding 1.130.0 release artifacts.
- **P1:** `runtime/core/artifact-lock.json`, `runtime/profiles/integrations/{artifact-lock.json,package.json,package-lock.json,ubuntu-packages.json}`, `scripts/build-profile-runtime.sh`.
- **P2:** `internal/nativegitlab/`, `internal/daemon/integrations/gitlab_linux.go`, `internal/daemon/gitlab_clone_linux.go`, `internal/cli/gitlab_linux.go`.
- **P3:** `scripts/go-binary-notices.py`, `scripts/integrations-runtime-build.py`, current `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES`.
- **P4:** `TESTING.md`, `scripts/test-glab-interop.sh`, `internal/nativegitlab/glab_interop_linux_test.go`, `scripts/test-profile-runtime-build.py`.
- **P5:** `internal/host/integrations_linux.go`, `internal/host/integrations_linux_test.go`, `docs/operations.md` (Build and verify runtime archives).
