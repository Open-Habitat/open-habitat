Verdict: safe-to-bump

# glab 1.130.0 → 1.140.0

The shared GitLab login still works in both directions. The new restrictions concern repository-local configuration, not the global login file Open Habitat shares with glab. Both Linux downloads matched upstream checksums and passed notice verification. No adapter or browser change is needed.

## Installability and provenance

On 2026-12-15 at about 15:05 UTC, GitLab's [latest release endpoint](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/permalink/latest) returned [v1.140.0](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.140.0), published at 12:20 UTC, not upcoming. It had under three hours of exposure. The [release history](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=20) shows the same publisher from 1.130 through 1.140. The [tag diff](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.140.0) includes ownership-rule edits, but no apparent project or registry transfer. The [Go proxy](https://proxy.golang.org/gitlab.com/gitlab-org/cli/@v/v1.140.0.info), release and both binaries' `go version -m` agree on `4f7fcdcd05f877a586ed541e6e19a3395c7d5c1c`.

The [GoReleaser configuration](https://gitlab.com/gitlab-org/cli/-/blob/v1.140.0/.goreleaser.yml) changed release messaging, not Linux packaging. GitLab generic packages supply the tarballs. I found no Linux signature or provenance attestation among the release assets. [checksums.txt](https://gitlab.com/gitlab-org/cli/-/releases/v1.140.0/downloads/checksums.txt) verifies integrity against the same publisher, not independent origin. npm signatures, attestations, engines and lifecycle scripts do not apply. `scripts/integrations-runtime-build.py` extracts `bin/glab` without running an installer. Both are static ELF binaries built with Go 1.27.5 and CGO disabled. The source Go minimum remains 1.27.0; no recipient Go installation, Node native module or change to Node 22.23.5 (`runtime/core/artifact-lock.json`) is required.

Measured bytes versus [1.130.0](https://gitlab.com/gitlab-org/cli/-/releases/v1.130.0), not final recompressed profile sizes. Old downloads and members matched the current lock.

| Target | Download, old → new | Executable, old → new |
| --- | ---: | ---: |
| [linux-amd64](https://gitlab.com/gitlab-org/cli/-/releases/v1.140.0/downloads/glab_1.140.0_linux_amd64.tar.gz) | 20,206,088 → 21,710,841 | 56,279,200 → 59,515,040 |
| [linux-arm64](https://gitlab.com/gitlab-org/cli/-/releases/v1.140.0/downloads/glab_1.140.0_linux_arm64.tar.gz) | 18,484,645 → 19,845,501 | 52,560,032 → 55,312,544 |

Candidate SHA-256, measured separately for each layer:

| Target | Archive | `bin/glab` |
| --- | --- | --- |
| amd64 | `122d79b077a23cebe169e9fc529b2fb94dcb7591babf9dfd6ece0ef32ef12b3c` | `70740c626a6a39dabbe23eaac6e8ce150ba3a64dfd83af96557c2b0df0feb08c` |
| arm64 | `1ba946e3599f9a32ffde4726c11aa9a24e7640ae80c6933a03e754e5600767b5` | `fde2c76b777615e0aff5ffe243ab4a7b51825e4dc65b17a0b5faea6d8d97b26a` |

### Dependencies and licensing

The [MIT licence](https://gitlab.com/gitlab-org/cli/-/blob/v1.140.0/LICENSE) is byte-identical to [1.130.0](https://gitlab.com/gitlab-org/cli/-/blob/v1.130.0/LICENSE). Comparing [old](https://gitlab.com/gitlab-org/cli/-/blob/v1.130.0/go.mod) and [new](https://gitlab.com/gitlab-org/cli/-/blob/v1.140.0/go.mod) manifests and embedded modules: the MCP SDK disappears, TOML becomes direct and the GitLab client moves from 3.46.1 to 3.63.0. New modules are go-crypto and circl (consistent with [signing-key checks](https://gitlab.com/gitlab-org/cli/-/blob/v1.140.0/internal/api/artifactcentral/keys.go)), bitset, tone, oksvg and rasterx. No unexplained installer dependency surfaced.

In scratch, `scripts/go-binary-notices.py generate` accepted both binaries together, verifying module downloads against Go checksum data and the tagged `go.sum` for vendored dependencies. `check` passed for each binary. Compared with `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES`, additions are BSD-family texts, a patent grant and Apache-2.0 with NOTICE for tone. The GitLab client's changed `license_templates_test.go` is test source captured by filename, not a relicensing. Retain the generated notices and source availability information, including existing MPL-2.0 obligations. This does not prove a reproducible upstream build.

## Compatibility and product impact

From the [intervening changelogs](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=20) and [configuration diff](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.140.0):

- Scripts invoking glab directly can lose experimental `glab mcp` (1.131). `artifact-registry` became `artifact-central` (1.139). Habitat calls neither command. Governed projects can offer Minder setup; the bump must not enable agent hooks or session reporting.
- Repository settings can no longer choose programs (1.133) or override [host settings](https://gitlab.com/gitlab-org/cli/-/commit/ca0e0510) (1.139); 1.140 [warns about local host keys](https://gitlab.com/gitlab-org/cli/-/commit/d15a25f5). Unreadable configuration now exits 1. OAuth defaults expanded in 1.136 and piped login became noninteractive in 1.137. These do not require migrating global file-backed personal access tokens.
- `internal/host/integrations_linux.go` qualifies the tool. `internal/daemon/integrations/gitlab_linux.go` gates GitLab availability on it. `internal/nativegitlab/{store_linux.go,logins.go,lifecycle_linux.go}` shares `config.yml` and its lock; OAuth and keyring-only credentials are not adopted. Identity, token checks and project listing use native API reads, not parsed CLI output. Origin matching, cloning and Git credentials run through `internal/daemon/{forges_linux.go,gitlab_clone_linux.go}`, `internal/cli/gitlab_linux.go` and `internal/nativegitlab/credential.go`.

At `ffa042bf2c477dacba9a69f0dd47e20ffed33617`, `OH_GLAB_BINARY` pointing to the verified amd64 member and `go test -count=1 -v ./internal/nativegitlab -run '^TestShippedGlab'` passed both synthetic tests. glab used and preserved Habitat's login, failed with the expected 401 after disconnect, and Habitat accepted glab's login and rejected a duplicate. This was not live-provider, distinct-user, arm64 execution or rebuilt-profile evidence.

## Mechanical bump and proof

1. Update both download filenames, URLs and archive digests in `runtime/profiles/integrations/artifact-lock.json`, plus both tool versions, archive references and member digests. Preserve targets, `bin/glab`, MIT and notice references. Regenerate `glab-THIRD-PARTY-NOTICES` with `python3 scripts/go-binary-notices.py generate --out FILE AMD64_BINARY ARM64_BINARY`, then `check FILE BINARY` for each. No carried glab patch, generic NOTICE, npm lock, product Go module, Rust crate/licence record, browser lock or core change.
2. Update the accepted version in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, both inventory and version assertions in `scripts/test-integrations-runtime.py`, and the integrations list in `docs/operations.md`.
3. Run `python3 scripts/test-profile-runtime-build.py` and `scripts/test-focused.sh --area go --go-package PACKAGE` for `./internal/host`, `./internal/nativegitlab`, `./internal/daemon/integrations` and `./internal/cli` for closure and connector regressions.
4. On each native target run `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT`, `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` and `scripts/test-glab-interop.sh ABSOLUTE_GLAB` against the packaged tool. Regenerate `integrations.tar.gz` and `artifact.json` including component and file records. Combine with matching core via `runtime-release manifest` for the corresponding Ubuntu platform and verify the closure against the approved digest. See `TESTING.md`, `runtime/profiles/AGENTS.md` and `docs/operations.md` under “Build and verify runtime archives”.

## Opportunities outside the bump

- Start with an agent example for experimental [GLQL analytics queries](https://gitlab.com/gitlab-org/cli/-/blob/v1.140.0/internal/commands/analytics/query/query.go). Specify the project, require GitLab 18.7 (19.1 for analytics mode), and label results as the first page of at most 100 rows. No new daemon authority is needed.
- [Note URLs for issue and merge-request edits](https://gitlab.com/gitlab-org/cli/-/commit/93383eaa) could support a paste-link workflow. A product action would need to bind the URL to the selected connection and project, preview the exact note, and confirm edits or deletion. Keep these writes out of the existing read-only catalog.
