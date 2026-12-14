Verdict: safe-to-bump

# glab 1.130.0 → 1.139.0

The new restriction on repository-local configuration is compatible with Open Habitat: both sides use the person's global glab file for host logins. Both shared-login tests passed with the candidate on linux-amd64. Both target downloads matched upstream checksums and passed the generated notice check. The bump changes packaging inputs and version assertions, not the GitLab adapter or browser contract.

## Installability and supply chain

On 2026-12-14 the [latest release endpoint](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/permalink/latest) returned [v1.139.0](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.139.0), published at 03:02 UTC that day, not upcoming. It had less than a day of exposure. The [Go proxy record](https://proxy.golang.org/gitlab.com/gitlab-org/cli/@v/v1.139.0.info) and release agree on commit `98e158fceb0268f14ba088c85194a0d1db9c856e`. The [tag diff](https://gitlab.com/gitlab-org/cli/-/compare/v1.130.0...v1.139.0) includes CODEOWNERS and approval changes, but the project, module and GitLab generic package registry remain the same. No publisher transfer was apparent; this does not authenticate individual maintainers.

The [build configuration](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/.goreleaser.yml) uses code-signing hooks for macOS and Windows. No corresponding Linux signature or provenance attestation was identified in the release assets. Matching [checksums.txt](https://gitlab.com/gitlab-org/cli/-/releases/v1.139.0/downloads/checksums.txt) checks downloaded bytes, not independent publisher identity. npm registry signatures, npm provenance, engines and install scripts do not apply. `scripts/integrations-runtime-build.py` extracts `bin/glab` rather than running an installer. Both targets contain static Go ELF executables, not Node native modules. The Go directive stays at 1.27.0; the binaries embed Go 1.27.5. Neither a recipient Go toolchain nor a change to Node 22.23.5 (`runtime/core/artifact-lock.json`) is needed.

Measured bytes from the [old release](https://gitlab.com/gitlab-org/cli/-/releases/v1.130.0) and candidate. These are individual glab assets, not final integrations archive sizes. The hashes are of the compressed downloads.

| Target | Archive, old → new | Executable, old → new | Candidate SHA-256 |
| --- | ---: | ---: | --- |
| [linux-amd64](https://gitlab.com/gitlab-org/cli/-/releases/v1.139.0/downloads/glab_1.139.0_linux_amd64.tar.gz) | 20,206,088 → 21,674,526 | 56,279,200 → 59,412,640 | `29450bcad663009f2d8ba8cd22ecf0898ab57b78e73ec4761bdf3d957665c0ba` |
| [linux-arm64](https://gitlab.com/gitlab-org/cli/-/releases/v1.139.0/downloads/glab_1.139.0_linux_arm64.tar.gz) | 18,484,645 → 19,808,212 | 52,560,032 → 55,181,472 | `6c280a43a65e65ea7fa61a3007dcf80a62815f9dc14b55f03991a33f70324c6e` |

### Compatibility and licences

Reviewed the [intervening release notes](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases?per_page=12) and compared extracted [old](https://gitlab.com/gitlab-org/cli/-/archive/v1.130.0/cli-v1.130.0.tar.gz) and [new](https://gitlab.com/gitlab-org/cli/-/archive/v1.139.0/cli-v1.139.0.tar.gz) sources. User scripts may see these changes:

- 1.131 removes experimental `glab mcp`. 1.139 renames `artifact-registry` to `artifact-central`; the [legacy command](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/internal/commands/artifactcentral/artifactcentral.go) still runs with a warning. Habitat depends on neither command.
- 1.133 excludes executable settings from local overrides. 1.139 also [ignores local host and per-host keys](https://gitlab.com/gitlab-org/cli/-/commit/ca0e0510) and exits 1 on unreadable configuration. This does not move global `config.yml`, replace `config.lock` or require a PAT migration. 1.136 expands OAuth defaults and 1.137 treats piped login input as noninteractive. Habitat uses file-backed PATs, not OAuth or keyring-only records.
- Governed projects can prompt for Minder setup, and agents can see [skill update notices](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/internal/commands/update/skill_updates.go) with background remote checks. These are CLI behaviors, not package installation steps. Do not opt users into hooks or recording as part of the bump.

`LICENSE` remains byte-identical MIT. Comparing [go.mod](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/go.mod) and binary inventories shows the MCP SDK dropping out, TOML becoming direct, and the GitLab API client moving from 3.46.1 to 3.63.0. New crypto modules (go-crypto, circl) accompany [package signing-key verification](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/internal/api/artifactcentral/keys.go); other additions include bitset, tone, oksvg and rasterx. No unexplained installer dependency surfaced.

In scratch, `scripts/go-binary-notices.py generate` accepted both binaries together, checking a common module inventory against Go checksum data and the release's `go.sum`; `check` passed separately for each. Compared with `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES`, new licence texts are BSD-family and Apache-2.0 with a NOTICE. The changed `license_templates_test.go` section is source picked up by filename, not a licence change. Keep the full generated notices and source availability information for existing bundled obligations, including MPL-2.0. This verifies notice inputs, not reproducibility of the upstream build.

## Product paths and evidence

At `5a061c2ab7d53af743090ba99fd886646df3b993`, `internal/nativegitlab/{store_linux.go,logins.go,lifecycle_linux.go}` shares the login file with glab. `client.go` and `projects.go` read GitLab directly for identity and project discovery. Connection settings and catalog routes live in `internal/daemon/integrations/gitlab_linux.go`; cloning uses `internal/daemon/gitlab_clone_linux.go` and the path-scoped Git helper in `internal/cli/gitlab_linux.go` and `internal/nativegitlab/credential.go`. They do not parse glab's CLI output. Agents and terminal users invoking the bundled tool see the upstream command changes directly.

Ran the compiled `./internal/nativegitlab` tests matching `^TestShippedGlab` with `OH_GLAB_BINARY` set to the verified amd64 executable and synthetic configuration. Both passed: glab used and preserved Habitat's login, disconnect produced the expected 401, and Habitat adopted glab's own login and refused a duplicate. This was not a live-provider, container isolation or native arm64 test. Full profile builds remain to be done with the changed pin.

## Mechanical bump and checks

1. In `runtime/profiles/integrations/artifact-lock.json` replace both download filenames, URLs and hashes and both tool versions and archive references. Keep the target mappings, member and licence references. Regenerate `glab-THIRD-PARTY-NOTICES` with `python3 scripts/go-binary-notices.py generate --out FILE AMD64_BINARY ARM64_BINARY`; run `check FILE BINARY` for each.
2. Raise the accepted version in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, and inventory and version smoke assertions in `scripts/test-integrations-runtime.py`. No carried glab patch, generic NOTICE edit, npm package lock, product Go module, Rust crate/licence record, browser lock or core pin change is needed.
3. Run `python3 scripts/test-profile-runtime-build.py` and `scripts/test-focused.sh --area go --go-package PACKAGE` for `./internal/host` (including `TestIntegrationsClosurePinsTools`), `./internal/nativegitlab`, `./internal/cli` and `./internal/daemon/integrations`.
4. On each native target run `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT`, `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME` and `scripts/test-glab-interop.sh ABSOLUTE_GLAB` with the newly packaged binary. Rebuild the integrations archive, component/file records and `artifact.json`; combine with matching core using `runtime-release manifest` for the corresponding Ubuntu platform and `runtime-release verify` with the approved manifest digest. See `TESTING.md`, `runtime/profiles/AGENTS.md` and `docs/operations.md` under “Build and verify runtime archives”.

## Optional follow-ups, outside the bump

- Prefer [API JSON filtering](https://gitlab.com/gitlab-org/cli/-/blob/v1.139.0/internal/commands/api/api.go) in agent examples to keep responses small. Document that `--jq` runs per page, not over all paginated results. No daemon API is needed.
- [Runner creation and Go module publication](https://gitlab.com/gitlab-org/cli/-/releases/v1.139.0) could support explicit release workflows. First-class controls would need project selection, permission checks, confirmation of writes and protected handling of returned runner credentials.
- [Minder policy reporting](https://gitlab.com/gitlab-org/cli/-/releases/v1.139.0) now queues decisions for upload. Integration would require a separate consent and data-retention decision, per-user hook ownership and tests of what leaves the session. Shipping the CLI does not authorize that integration.
