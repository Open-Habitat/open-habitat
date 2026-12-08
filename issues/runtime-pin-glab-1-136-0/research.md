Verdict: safe-to-bump

# glab 1.130.0 → 1.136.0

Assessed on 2026-12-08 against product commit `c1ca66575e6cd48c0455f5ac7188c7e0e38b36ae` and upstream tag commit `bf1be9739f45835bad0e65799f879eb4bdb41625`. This is a recommendation for a mechanical bump, not release qualification: no pin or generated product input was changed. The candidate's amd64 binary passes the existing shared-login interoperability tests; both target binaries have matching module inventories and successfully generated notices. [U1, U2, P1]

## 1. Installability and upstream changes

### Compatibility

This is a prebuilt, statically linked Go CLI, not an npm package. Both downloaded ELF binaries report Go **1.27.4**, `CGO_ENABLED=0`, and their expected architectures. Upstream `go.mod` still requires Go **1.27.0**, as at 1.130.0. Habitat's actual Node pin is **22.23.5** in both artifact locks; glab neither uses that Node nor adds a Node engine/native-addon requirement. No host Go installation is needed to execute glab. The notice-generation workflow does need Go and network access. [U2, U3, P1, P2]

Changes across all six intervening releases matter, even though no adaptation of Habitat's supported PAT-based connection contract was found:

- **1.131.0 removes experimental `glab mcp`.** This breaks callers of that command. Searches of `runtime/`, `internal/` and `web/src/` found no product registration or invocation of it: Habitat's MCP relay is not a wrapper around glab's removed server. User-created configurations invoking it would need migration independently of the product. The release also persists a self-rotated token, improves debug-response redaction and suppresses upgrade banners in CI/non-terminal stderr. [U4, P3]
- **1.132.0–1.133.0 tighten local configuration:** failed Git repository discovery no longer loads a local config; repository-local editor, browser and pager settings no longer choose executable programs. Global settings/environment remain available. These are security hardening changes, not a change to Habitat's native global login file, host entries or lock protocol. [U5, U6, U9]
- **1.134.0–1.135.0 expand artifact-registry login and dependency-firewall behavior**, including apt/dnf setup, token exchanges, package-manager aliases and proxy handling. These commands are not run by Habitat's integration adapter or runtime installer. [U7, U8, P3]
- **1.136.0 changes OAuth defaults** for self-managed/Dedicated servers, retaining the issuing client ID in `oauth2_issuing_client_id`; it also changes rate-limit handling so a response requiring a whole-window wait fails promptly. Habitat deliberately does not consume OAuth logins: `internal/nativegitlab/logins.go` classifies them separately, and the UI explains that they remain glab-only. Ordinary PAT host entries, `use_keyring`, configuration-directory selection and `config.lock` remain compatible in the inspected source diff and amd64 interop tests. [U1, U9, P3]

**New ambient behavior to know about:** since 1.135.0, an otherwise ordinary glab command can start a detached AI Governance availability check and later offer `glab minder setup`. The source gates this on a supported OS, non-CI execution, a Git repository, an installed supported agent and no existing setup; a coding agent receives an advisory on stderr rather than an interactive question. The cache throttles checks. It does **not** silently install hooks or upload transcripts just because glab was upgraded: setup remains a separate consent flow. `GLAB_NO_MINDER_PROMPT=true` disables both offers and checks. No global setting should be written as part of this bump. This remains native CLI behavior, not a new Habitat governance integration. [U8, U10]

### Licence and dependency closure

The main `LICENSE` is byte-identical across the two source tags: MIT. I regenerated notices in scratch from **both downloaded candidate binaries**, using `scripts/go-binary-notices.py generate`. It succeeded, including Go checksum-database verification and the vendored build's module hashes obtained from the release's `go.sum`. Both module blocks are identical; both pass the script's `check`. [U2, U3, P2]

Comparing the resulting licence sections with the checked-in 1.130.0 notices found no changed licence terms for retained modules. Newly linked modules include:

| Module | Licence | Why it appears |
| --- | --- | --- |
| `charm.land/tone v0.2.0` | Apache-2.0, with NOTICE | Updated terminal/UI dependencies |
| `github.com/ProtonMail/go-crypto v1.5.2` | BSD-3-Clause, with patent grant | OpenPGP registry signing-key verification |
| `github.com/cloudflare/circl v1.6.3` | BSD-3-Clause | Crypto dependency of that graph |

`go-toml/v2` moves from indirect to direct and is used by Cargo registry configuration parsing. The MCP SDK and associated schema/encoding dependencies disappear. Other changes include the GitLab API client `v3.46.1 → v3.62.0`, updated `golang.org/x/*`, terminal libraries, Docker CLI and Kubernetes libraries. These additions correspond to inspected functionality rather than unexplained binary payloads. The Go runtime changes from 1.27.3 to 1.27.4, retaining its licence/patent text. This is a notice/module review, not a comprehensive vulnerability scan or a reproducible-build proof. [U3, U11, P2]

### Supply chain and release age

The release API reports publication **2026-12-08 12:18:11 UTC**, `upcoming_release: false`; it was the newest entry returned on this assessment date. It is a same-day release with little field exposure. Release ownership remains `gitlab-org/cli`; old and new release metadata identify the same publishing account ID. This is continuity evidence, not proof that all maintainer permissions are unchanged. [U1, U2, U4]

The official release links resolve to the same project's GitLab generic package registry. Both downloaded tarballs match the official `checksums.txt`. The release lists a GitLab release-evidence JSON, but no Linux signing/provenance sidecars were listed and none was cryptographically verified here. Checksums obtained from the same upstream are integrity pins, not independent publisher authentication. **npm registry signatures and npm provenance are inapplicable**: these files are not npm artifacts. Do not equate glab's new ability to verify other artifacts' attestations with an attestation of glab itself. [U1, U2]

The inspected GoReleaser build settings still disable CGO; the configuration diff changes release announcement formatting, not the Linux build pipeline. Habitat extracts `bin/glab` and its licences without running an upstream installer or npm lifecycle script. Explicit glab commands can download other executables (including Minder), but those are not bundled into Habitat by this pin and are not needed for its GitLab connector. [U3, U10, P2]

### Both archive targets

Measured compressed and executable sizes, in bytes, from official releases:

| Target | 1.130.0 archive | 1.136.0 archive | 1.130.0 executable | 1.136.0 executable |
| --- | ---: | ---: | ---: | ---: |
| linux-amd64 | 20,206,088 | 20,752,123 | 56,279,200 | 57,405,600 |
| linux-arm64 | 18,484,645 | 18,939,390 | 52,560,032 | 53,346,464 |

Each tarball contains `bin/glab`, `LICENSE`, `README.md` and `CHANGELOG.md`. There are no npm native modules or target-specific ancillary downloads required to run the extracted executable. These are upstream member sizes, not a prediction of the final integrations archive's compression. Both targets remain available. [U1, U2, U4]

Verified candidate SHA-256 values:

```text
linux-amd64  e2fbfd86f1fd4387e43b65390cc4afaaae4b4c35c774c79c12fb1f5cf149d235
linux-arm64  bd3dfb355320f8841773e4639edc0126ecdbbbe16aec9650541cf63bf6f77990
```

## 2. Mechanical bump scope and checks

Change only glab's affected records in a subsequent implementation:

1. `runtime/profiles/integrations/artifact-lock.json`: both download filename/URL/SHA-256 records and both target-specific tool version/archive records. Keep `member: bin/glab`, the MIT declaration and notice references.
2. Regenerate `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES` from **both** candidate binaries using `scripts/go-binary-notices.py generate --out ... BINARY_AMD64 BINARY_ARM64`. Generation already succeeded in scratch; repeat for the committed input.
3. Raise the accepted version in `internal/host/integrations_linux.go` and corresponding fixtures in `internal/host/integrations_linux_test.go`; update both version tables/assertions in `scripts/test-integrations-runtime.py`. Update the operator's published tool inventory in `docs/operations.md`.
4. Rebuild integrations for each target; regenerate its component/file/licence inventory, `artifact.json`, archive digest and release manifest through the normal builders. Use matching native-architecture builders as required by the integrations npm build. A fresh manifest must describe the new integrations bytes, even when unchanged core bytes are reused.

**Not affected:** npm `package.json`/`package-lock.json`, browser lock, Ubuntu requirements, Rust/Cargo licence records, core agent-tool constants, product `go.mod`/`go.sum`, generated browser contracts. This is an upstream binary, not a Go library dependency of Habitat. There is no carried glab source patch; the Claude bridge and Microsoft scope patches belong to other components and remain unchanged. [P1, P2, P4]

Focused evidence for the implementation:

- `python3 scripts/test-profile-runtime-build.py`: target-lock agreement, inventory and notice-binding/refusal logic.
- `./scripts/build-profile-runtime.sh --target TARGET integrations ABSOLUTE_NEW_OUTPUT`, for each target, followed by `python3 scripts/test-integrations-runtime.py ABSOLUTE_NEW_OUTPUT CORE_RUNTIME`: actual sealed payload, versions, minimal environment and inventory.
- `scripts/test-glab-interop.sh ABSOLUTE_CANDIDATE_BINARY`: both native login directions, glab config writes preserving the login and Habitat disconnect removing authentication. Repeat natively on arm64; it accepts a cross-built `nativegitlab` test executable as its second argument.
- Affected native GitLab, daemon integrations and CLI tests through `scripts/test-focused.sh --area go --go-package ...`; host integration closure/version tests (`TestIntegrationsClosure`, `TestMergeIntegrationTools`) and the release manifest verifier. These catch a stale accepted version even when the binary itself runs.
- Validate the new complete release closure with `cmd/runtime-release` as documented in `docs/operations.md`; do not call a tarball checksum alone release acceptance. [P1–P4]

### Evidence actually run here

- Downloaded both old/new source archives and both old/new target tarballs; compared config, dependency, licence and GoReleaser inputs and the intervening release notes.
- Candidate checksums matched; ELF inspection confirmed static amd64/arm64 targets; embedded module lists matched across targets.
- Notice generation and both `check` invocations: **passed**.
- `timeout 180 bash scripts/test-glab-interop.sh CANDIDATE_AMD64`: **passed**, both `TestShippedGlabUsesHabitatsLogin` and `TestShippedGlabLoginIsAConnection`. The disconnect case intentionally sees HTTP 401. These are disposable same-UID fixtures, not distinct-UID or live GitLab evidence.
- `python3 scripts/test-profile-runtime-build.py`: **passed, 16 tests** against the unchanged product locks; this tests builder logic, not a completed candidate runtime.
- Report validation: `python3 scripts/validate-project-view.py` and `git diff --check`.

Not run: native arm64 execution, complete rebuilt integrations archives, new-manifest closure verification, live OAuth/GitLab service tests, governance setup, a full vulnerability scan or installation/upgrade qualification. These limits do not identify a product contract change; normal bump/build acceptance must still be completed before shipping.

## 3. Product features touched

- **GitLab connection listing/connect/disconnect and token status:** `internal/daemon/integrations/gitlab_linux.go`, backed by `internal/nativegitlab/{store_linux.go,logins.go,lifecycle_linux.go,client.go}`. The shared native file is the critical interoperability boundary; the adapter performs its own fixed API reads rather than parsing general glab command output.
- **Repository browsing and workspace clone/pull/push:** `internal/nativegitlab/projects.go`, `internal/daemon/gitea_clone_linux.go` (shared forge implementation), `internal/daemon/gitea_transfer_linux.go`, and `internal/cli/gitlab_linux.go` (path-scoped credential helper). Their tokens come from the same login store.
- **Connection UI and tool availability:** `web/src/app/integrations.ts`, `web/src/text/gitlab.tsx`, `internal/daemon/integrations/handler_linux.go` and `internal/host/integrations_linux.go`.
- **Agents/terminal invoking native glab:** receive all CLI improvements, removals and changed output behavior above. This is broader than the UI connector, but does not automatically add new Habitat API methods or MCP tools. [P3]

## 4. Optional capabilities for the conductor

These are proposals, **not part of the bump**:

| Upstream capability | What a product feature would require |
| --- | --- |
| Pipeline watching/tracing by URL, manual-job failure status, scheduled MR merging, issue-note editing | A deliberately scoped GitLab action surface, explicit write approvals, cancellation/error contracts and synthetic API tests. Agents can already invoke the native commands without such a UI. [U1] |
| Artifact-registry Go login/GOAUTH helper and CI token exchange/cache | An opt-in per-person setup experience, credential/config ownership rules and expiry tests. Do not alter host apt/dnf or install generated systemd timers as part of a runtime bump. [U7, U8, U1] |
| Sigstore attestation verification on self-managed GitLab | Explicit trust-root/issuer policy, external verifier availability and failure evidence; not merely a button assuming every GitLab asset is attested. [U4] |
| Minder governance/policy snapshots and dependency-firewall expansion | A separate architecture/privacy decision before adding product-managed transcript collection, agent hooks or package proxying. Identify the data sent, consent/revocation model and per-user process boundary. Do not register these automatically. [U5, U7, U8, U10] |
| Built-in OAuth client on supported self-managed/Dedicated servers | A new native OAuth ownership/refresh contract if Habitat is to consume those logins. Current product behavior correctly leaves OAuth connections to glab. [U1, U9, P3] |

## 5. Verdict rationale

**Safe to bump mechanically:** the official binaries exist for both targets; integrity and notice generation succeed; the current PAT/config interoperability tests pass with the real amd64 candidate; no product use of the removed MCP command or dependence on repository-local executable settings was found. New native OAuth and governance behavior does not require the product to adopt those capabilities. No licence, unexpected dependency, yanked/superseded-release or other supply-chain blocker was established. This is not a claim that every upstream command is behaviorally unchanged or that the unbuilt candidate archives are already qualified. [U1–U11, P1–P4]

## Sources

Upstream primary material (retrieved 2026-12-08; GitLab API used because the release HTML is JavaScript-rendered):

- **U1:** [1.136.0 release metadata, notes and assets](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.136.0).
- **U2:** [Release listing](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=10), [candidate checksums](https://gitlab.com/gitlab-org/cli/-/releases/v1.136.0/downloads/checksums.txt), and the amd64/arm64 tarballs linked by U1.
- **U3:** [Full tag comparison](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.136.0), [candidate source archive](https://gitlab.com/gitlab-org/cli/-/archive/v1.136.0/cli-v1.136.0.tar.gz), [baseline source archive](https://gitlab.com/gitlab-org/cli/-/archive/v1.130.0/cli-v1.130.0.tar.gz). Inspected `go.mod`, `go.sum`, `LICENSE`, `.goreleaser.yml`, configuration and command code.
- **U4:** [1.131.0 release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.131.0), [1.130.0 baseline metadata/assets](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.130.0).
- **U5:** [1.132.0 release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.132.0).
- **U6:** [1.133.0 release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.133.0).
- **U7:** [1.134.0 release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.134.0).
- **U8:** [1.135.0 release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.135.0).
- **U9:** [Candidate configuration source](https://gitlab.com/gitlab-org/cli/-/tree/v1.136.0/internal/config), compared with the same directory in U3's baseline.
- **U10:** [Setup-offer implementation](https://gitlab.com/gitlab-org/cli/-/blob/v1.136.0/internal/commands/govern/setupprompt/setupprompt.go), [setup command](https://gitlab.com/gitlab-org/cli/-/blob/v1.136.0/internal/commands/govern/setup/setup.go), [main command lifecycle](https://gitlab.com/gitlab-org/cli/-/blob/v1.136.0/cmd/glab/main.go).
- **U11:** [Registry key verification](https://gitlab.com/gitlab-org/cli/-/blob/v1.136.0/internal/api/artifactregistry/keys.go); dependency licence texts obtained through the checksum-verified module downloads performed by P2's generator.

Repository primary evidence (paths relative to the assessed commit):

- **P1:** `runtime/profiles/integrations/artifact-lock.json`, `runtime/core/artifact-lock.json`, `internal/host/integrations_linux.go`, `internal/host/integrations_linux_test.go`, `scripts/test-integrations-runtime.py`.
- **P2:** `scripts/go-binary-notices.py`, `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`, `scripts/test-profile-runtime-build.py`, `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES`.
- **P3:** Product paths named in section 3; `internal/nativegitlab/glab_interop_linux_test.go`, `scripts/test-glab-interop.sh`; scoped search for glab MCP consumers.
- **P4:** `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md` (Build and verify runtime archives).
