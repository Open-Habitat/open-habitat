Verdict: safe-to-bump

# glab 1.130.0 → 1.135.0

Assessed on 2026-12-03 against product revision `c836c1ec05d324dbea5246787e7a1a1d4436e54f`. This is a mechanical integrations-runtime update, **including regenerated Go notices and exact-version verifier fixtures**, not permission to enable new upstream services. The candidate's amd64 binary passes the product's real-binary shared-login tests. No product contract adaptation was identified. Both architecture downloads and their embedded dependency closure were checked; arm64 execution and full integrations archive builds remain bump-time checks.

## 1. Installability, compatibility and supply chain

### Release and requirements

The official release API reports tag `v1.135.0`, commit `97b6c4d8327a8c49a4059d71a4a8fff8c78bec5f`, published **2026-12-03 04:30:49 UTC**, not an upcoming release. The releases listing still had it first at research time (approximately 09:40 UTC): about five hours old, not superseded. This is limited burn-in, not evidence of a regression. The previous pin was released on November 10. Sources: [release metadata](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.135.0), [release listing](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=3), [old release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.130.0).

This component is **not npm**: Habitat takes official GitLab generic-package-registry tarballs containing native Go executables. npm engines, registry signatures, npm provenance and npm lifecycle scripts therefore do not apply. Both binaries are statically linked ELF files, with no Node native modules or dynamic libc dependency. Their embedded toolchain advances from Go 1.27.3 to 1.27.4; source `go.mod` still requires Go 1.27.0. No Go installation is needed to run them, and the product's pinned Node **22.23.5** is unaffected. Sources: downloaded release artifacts, upstream [go.mod](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/go.mod) and [.goreleaser.yml](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/.goreleaser.yml); product `runtime/core/artifact-lock.json`, `runtime/profiles/integrations/artifact-lock.json`.

### Compatibility changes worth knowing

The [straight tag comparison](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.135.0?straight=true) returned 365 commits and 614 changed paths without a comparison timeout. Both source archives were also downloaded to inspect complete files rather than trust truncated diff bodies. Relevant changes across the intervening releases:

- **1.131.0:** removes experimental `glab mcp`; `token rotate --self` now stores the replacement token; strengthens OAuth client-ID checking and debug-response token redaction; suppresses post-upgrade banners in CI/nonterminal stderr. Habitat does not register `glab mcp`, and its GitLab connector uses PAT entries rather than glab OAuth. Token rotation is relevant to the shared credential store but does not require a second store. [Release notes](https://gitlab.com/gitlab-org/cli/-/releases/v1.131.0).
- **1.132.0:** strips special mode bits from extracted job artifacts, fixes local-config behavior when Git discovery fails, and adds coding-agent detection and organization headers. [Release notes](https://gitlab.com/gitlab-org/cli/-/releases/v1.132.0).
- **1.133.0:** repository-local configuration may no longer choose executable programs; the global user configuration remains the place for those settings. This intentionally changes unsafe checkout-controlled behavior, not Habitat's login format. [Release notes](https://gitlab.com/gitlab-org/cli/-/releases/v1.133.0), [local-config implementation](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/internal/config/local_config.go).
- **1.134.0:** refuses Minder setup/uninstall from detected coding agents and adds relative date filters, explicit repository-list pagination and configured-host clone paths. [Release notes](https://gitlab.com/gitlab-org/cli/-/releases/v1.134.0).
- **1.135.0:** variable exports quote values and validate keys. Scripts consuming the prior unsafe textual output may observe differences; Habitat does not parse that output. New Minder setup offers deserve awareness, as detailed below. [Release notes](https://gitlab.com/gitlab-org/cli/-/releases/v1.135.0).

The native host-map login representation, per-host PAT and `use_keyring: "false"` contract remain compatible. Upstream `internal/config/config.go` retains its existing shared-write behavior; the relevant diff adds restrictions on local configuration, not a credential migration. The two actual-candidate interop tests passed, including logout refusal and preservation after glab writes. Product sources: `internal/nativegitlab/{logins.go,store_linux.go,lifecycle_linux.go,glab_interop_linux_test.go}`.

**Minder is not automatically enabled by the bump.** After eligible commands, upstream can start a detached project-governance check and cache its answer. It offers interactive setup only when supported agent state exists, no setup is already installed, the session is outside CI, and terminal/agent conditions permit. Detected agents receive an instruction to ask the person, not automatic setup. Supported state detection covers Claude Code, Codex, Cursor and OpenCode, not Pi directly; a person can nevertheless have these alongside Pi. Actual setup has its own consent step. This changes optional native CLI UX and background checks, but does not replace Habitat's connector, upload sessions merely by installing the tarball, or justify enabling governance on users' behalf. The native `no_minder_prompt` setting can disable the offer; this bump should not silently rewrite people's configuration. Source: [setup-offer implementation](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/internal/commands/govern/setupprompt/setupprompt.go).

### Licences and dependency changes

The upstream MIT `LICENSE` is byte-identical between the source tags. Generated candidate notices successfully verified **both binaries have the same module list**, downloaded the corresponding Go modules through the checksum database, and checked vendored dependency sums against the released main module's `go.sum`. Compared with the checked-in old notices, existing licence text sections are unchanged apart from an included client-library `license_templates_test.go` source fixture; the new legal-text sections are:

- `github.com/ProtonMail/go-crypto v1.5.2`: BSD-3-Clause and the accompanying patent grant.
- `github.com/cloudflare/circl v1.6.3`: BSD-3-Clause notices.

These additions support the new registry-key verification rather than an unexplained installer dependency. Five modules disappear with the MCP implementation: the MCP Go SDK, Google JSON-schema library, Segmentio encoding/asm and the URI-template library. Nineteen existing embedded modules change version, including GitLab client-go 3.46.1 → 3.59.0, Go x/*, Docker CLI, Bubble Tea, Lip Gloss, Goldmark and TOML. Existing MPL-2.0 dependencies remain; retain their source-availability notices. This is not a claim that the whole binary is MIT-only.

Sources: [old go.mod](https://gitlab.com/gitlab-org/cli/-/blob/v1.130.0/go.mod), [new go.mod](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/go.mod), [upstream MIT licence](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/LICENSE), [registry-key implementation](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/internal/api/artifactregistry/keys.go); checksum-verified module licence texts obtained by `scripts/go-binary-notices.py`, compared with `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES`.

### Artifact integrity and target effects

All four old/new tarballs were downloaded; their SHA-256 values match their respective official checksum lists. Old hashes also match the product lock. Candidate archives retain `bin/glab`; installing this extracted member runs no package install scripts. No glab source patch is carried by the profile builder. The module/version inspection and `file` identification confirm the expected architectures.

| Target | Old archive bytes | New archive bytes | Old executable bytes | New executable bytes |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 20,206,088 | 20,649,379 | 56,279,200 | 57,143,456 |
| linux-arm64 | 18,484,645 | 18,852,626 | 52,560,032 | 53,018,784 |

Candidate archive SHA-256:

```text
amd64 45d86ac243d76370c5c9e0bcd7766e4fe3096b842a871acf0736d94c8a9a6536
arm64 00420e2354523f5e587e45ee3b396a545d4cca3ab9f1c04b35b2ef5117c271e9
```

Extracted `bin/glab` SHA-256 (the second digest required by the lock):

```text
amd64 ba95b1e60d7c949be35d23f0728d68a57cb23f9b3a130a538bf29cd2e13cc151
arm64 5d85bf2101a38bb7a8f2a7c0b84ebe9286b76ca286153450cdb0d02de2bc4468
```

Sources: official [checksums](https://gitlab.com/gitlab-org/cli/-/releases/v1.135.0/downloads/checksums.txt), [amd64 archive](https://gitlab.com/gitlab-org/cli/-/releases/v1.135.0/downloads/glab_1.135.0_linux_amd64.tar.gz), [arm64 archive](https://gitlab.com/gitlab-org/cli/-/releases/v1.135.0/downloads/glab_1.135.0_linux_arm64.tar.gz). Sizes above are measured downloaded/extracted bytes, not predictions of the compressed whole-profile size.

Release assets still point into the same canonical project's generic package registry. CI changes restrict release/signing to the canonical project and gate releases on tests; code-owner changes give registry specialists ownership of registry paths. No repository transfer or unexplained dependency source replacement was found in the inspected range. This is not an exhaustive audit of maintainer-account access. The release API exposes GitLab release evidence, but no Linux detached signature or provenance attestation in its listed assets was verified. **Checksum agreement is integrity evidence, not independent publisher authentication or a reproducible-build proof.** Sources: release API above and [.gitlab-ci.yml](https://gitlab.com/gitlab-org/cli/-/blob/v1.135.0/.gitlab-ci.yml). Optional commands that download other tools, including Minder, are not part of this archive's locked closure and must not be enabled as part of the bump.

## 2. Mechanical bump and proof obligations

Update only the glab-related inputs and acceptance expectations:

1. `runtime/profiles/integrations/artifact-lock.json`: both download URL/filename/archive hashes and both tool version/member hashes. Keep target selection, MIT main licence and Go-notice association.
2. Regenerate `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES` using **both** candidate executables:
   `python3 scripts/go-binary-notices.py generate --out <notices> <amd64-bin/glab> <arm64-bin/glab>`.
   Do not merely change the version heading: module additions/removals and Go runtime notices change.
3. Raise glab's accepted version in `internal/host/integrations_linux.go`, the fixtures in `internal/host/integrations_linux_test.go`, and version/smoke assertions in `scripts/test-integrations-runtime.py`.
4. Rebuild integrations for each target with `scripts/build-profile-runtime.sh --target <target> integrations <fresh-absolute-output>` on a native target builder. Generated component/file inventories, notice digests, archive digest and release manifest must come from the rebuilt bytes, not hand-edited old outputs. Verify with the current `runtime-release` manifest/closure machinery described in `docs/operations.md`.

**Not affected:** core or integrations `package-lock.json`, browser lock, web lock, Rust/Cargo licence records, Pi version constants, Ubuntu requirements and core source patches. There is no glab patch to rebase. No new manually maintained licence inventory is needed beyond the existing Go-notices mechanism. Sources: the named locks, `scripts/{build-profile-runtime.sh,integrations-runtime-build.py,go-binary-notices.py}`, `internal/host/integrations_linux.go` and the runtime build section of `TESTING.md`.

Focused bump checks:

- `python3 scripts/test-profile-runtime-build.py` for target/pin selection; `python3 scripts/test-integrations-runtime.py <built-output> <core-runtime-directory>` for actual archive contents/version smoke tests (on each native target).
- `scripts/test-glab-interop.sh <verified-candidate-bin/glab>` on each architecture: actual CLI reads Habitat's PAT, writes without losing the connection, and logout has the expected effect.
- `scripts/test-focused.sh --area go --go-package ./internal/host` for exact-version closure and release validation; nativegitlab/integrations/daemon/CLI focused Go checks if any connector adaptation is attempted. No adaptation is presently indicated.
- Affected GitLab browser journey (`scripts/test-focused.sh --area browser --spec gitlab.spec.ts`) if changing connector/UI behavior, not a substitute for binary interop. Rebuilt runtime manifest verification is mandatory even if unit tests pass.

## 3. Product features touched

- **GitLab connection and account status:** `internal/daemon/integrations/gitlab_linux.go` and `internal/nativegitlab/{paths.go,logins.go,store_linux.go,lifecycle_linux.go,client.go}`. The daemon shares glab's native config; it does not delegate every operation to glab.
- **Project catalog, clone and Git credentials:** `internal/nativegitlab/{projects.go,credential.go,origin.go}`, `internal/daemon/{gitlab_clone_linux.go,forges_linux.go,gitea_transfer_linux.go}`, `internal/cli/gitlab_linux.go`. These use native API/Git paths and the path-scoped product helper, not glab's removed MCP server.
- **Availability and runtime acceptance:** `internal/host/integrations_linux.go`, the integrations builder and locks. Absence or a rejected exact version blocks the tool's release closure.
- **Agent and terminal GitLab workflows:** the packaged `runtime/bin/glab` exposes upstream MR, issue, CI, registry and other commands. Users' direct CLI scripts can observe the compatibility changes above even though Habitat's browser contract stays unchanged. `web/tests/gitlab.spec.ts` exercises the product-facing connection journey.

## 4. New capabilities — proposals, not bump scope

| Upstream capability | What a deliberate product feature would require |
| --- | --- |
| Registry login for apt/dnf/Go, verified repository keys and token refresh timers (1.134–1.135) | Explicit credential/config ownership and operator approval for system-level repository or timer changes. Do not equate this with permission to change host apt policy. |
| Broader dependency-firewall package-manager/proxy coverage, including job-level proxy and more executable aliases (1.131–1.135) | Opt-in workspace/CI integration, CA/proxy lifecycle, policy-failure UX and tests; never silently intercept all agents' package downloads. |
| Minder session governance and policy matching (1.131–1.135) | A separate architecture/privacy decision on transcript upload destinations, informed consent, supported agents, hook ownership and cleanup. Pi is not listed by the setup-offer detector; native support would need investigation. Do not add a competing session store just because upstream offers one. |
| Self-managed Sigstore attestation verification, service-account token commands, richer MR/CI operations (1.131–1.134) | Agents can invoke the native CLI without a browser feature. A product surface would need narrowly scoped permissions, result/error contracts and synthetic tests; admin token operations should not enter the ordinary PAT-connect flow. |

Sources: the five release-note pages and tagged implementation links above. These are possible future capabilities, not recommendations to schedule all of them.

## 5. Evidence and limits

Executed during research:

- Downloaded both tags' source archives, compared manifests/config/release build files, and read every intervening release's notes.
- Downloaded both architectures at both versions; checked official checksums, ELF architecture/static linkage, file sizes and embedded module lists.
- Generated candidate notices in disposable scratch with `scripts/go-binary-notices.py`: **passed**, including equal cross-target dependency lists and checksum-database verification. Compared legal-text sections with the existing notices.
- Ran `python3 scripts/validate-project-view.py`: **passed** (14 pages); `git diff --check`: **passed**.
- Ran candidate amd64 `glab --version`: **1.135.0 (97b6c4d83)**.
- Ran `scripts/test-glab-interop.sh` against that verified amd64 release binary: **both tests passed**. The logged HTTP 401 is the expected post-disconnect assertion, not a test failure.

Not run: arm64 execution, complete integrations builds, a release-manifest build, live GitLab credentials, or user-isolation installation tests. Research changes only this report. The recommended bump remains conditional on its usual packaging checks; there is no evidence-based reason to hold the candidate or demand a product redesign first.
