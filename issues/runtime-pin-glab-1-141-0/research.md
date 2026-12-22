Verdict: safe-to-bump

The shared GitLab login still works in both directions with the candidate on
linux-amd64. No change to Habitat's PAT format, credential helper or API calls
is needed. Raise the integrations pin and its verification records together.

## Release and compatibility

The [previous release](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.140.0)
and [candidate release and changelog](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/v1.141.0)
show the same project and release publisher, one week apart. The candidate was
less than a day old (2026-12-22 12:18 UTC) and still [latest](https://gitlab.com/api/v4/projects/gitlab-org%2Fcli/releases/permalink/latest)
when checked on December 22. No repository transfer or maintainer change was
apparent in the [95-commit comparison](https://gitlab.com/gitlab-org/cli/-/compare/v1.140.0...v1.141.0).

Two changes matter when assessing existing invocations:

- [Startup](https://gitlab.com/gitlab-org/cli/-/commit/badff403) now refuses mismatched real/effective UID or GID. The profile ships an ordinary executable, not a privilege transition.
- [Environment OAuth](https://gitlab.com/gitlab-org/cli/-/commit/5b0b1e0c) explicitly marked with `GLAB_IS_OAUTH2` no longer borrows a stored refresh token. Habitat shares a file-backed personal access token, not this OAuth flow. Minder's session alias and storage changes are outside that contract. No shared login schema migration surfaced in the diff.

The [Go module metadata](https://proxy.golang.org/gitlab.com/gitlab-org/cli/@v/v1.141.0.info)
and both binaries' `go version -m` agree on `891223a45848a277aa6baec87b1dfaa1a336a5c3`
(clean revision). [go.mod](https://gitlab.com/gitlab-org/cli/-/blob/v1.141.0/go.mod)
requires Go 1.27.0 to build; both versions ship static Go 1.27.5 ELF binaries
with CGO disabled, amd64 v1 or arm64 v8.0. No Go installation, Node engine,
native npm addon or install script is involved in running glab. Core's Node
22.24.0 (`runtime/core/artifact-lock.json`) is unaffected. These are GitLab
Generic Packages, not npm packages: npm signatures and provenance do not
apply. The release lists checksums but no detached signature or provenance
attestation. Matching hashes establish consistency, not independent authorship.

## Download and licence evidence

Downloaded `glab_<version>_linux_<arch>.tar.gz` from each release, compared
SHA-256 against the [old](https://gitlab.com/gitlab-org/cli/-/releases/v1.140.0/downloads/checksums.txt)
and [new](https://gitlab.com/gitlab-org/cli/-/releases/v1.141.0/downloads/checksums.txt)
checksum lists and hashed `bin/glab` separately. All four downloads matched;
old member hashes also matched the lock. Bytes below are upstream inputs,
not estimates of the recompressed integrations archive.

| Target | Download bytes, old → new | Executable bytes, old → new |
| --- | ---: | ---: |
| [linux-amd64](https://gitlab.com/gitlab-org/cli/-/releases/v1.141.0/downloads/glab_1.141.0_linux_amd64.tar.gz) | 21,710,841 → 21,869,349 | 59,515,040 → 59,920,544 |
| [linux-arm64](https://gitlab.com/gitlab-org/cli/-/releases/v1.141.0/downloads/glab_1.141.0_linux_arm64.tar.gz) | 19,845,501 → 19,997,855 | 55,312,544 → 55,640,224 |

```text
amd64 archive  0147da1669cc0833533cc31d444294a9cac14577637eb181a327383c7a063893
amd64 bin/glab f9408db7d6c054b2795f7343ac7bd8f47f564a68d9ae6801275821ba55b61043
arm64 archive  0ecd71faac5a744fbf0abd35224d2bda3a008f6211effd7190020c1f461d0e5e
arm64 bin/glab b99555ada5c1606df166a1c266910b3c7cd17b3031f03d269a399fc022cf830c
```

All four archives contain byte-identical MIT `LICENSE` files. Both targets
embed the same 145 dependency paths, none added or removed. Eighteen versions
changed, including JWT, keyring, Go networking/crypto, gRPC and Kubernetes
clients. Downloaded both versions of each changed module via `go mod download`;
all candidate sums matched the release's [go.sum](https://gitlab.com/gitlab-org/cli/-/blob/v1.141.0/go.sum).
The licence and notice files selected by `scripts/go-binary-notices.py` were
identical for every changed pair. No new licence obligations found.

## Bump and evidence required

1. In `runtime/profiles/integrations/artifact-lock.json`, update both download filenames, URLs and archive hashes, then both component versions, archive references and member hashes above. Keep `bin/glab`, MIT and the existing notice mapping. Regenerate `runtime/profiles/integrations/glab-THIRD-PARTY-NOTICES` with `python3 scripts/go-binary-notices.py generate --out OUTPUT AMD64_BINARY ARM64_BINARY`, then run its `check OUTPUT BINARY` for each. The release embeds its version; no `--main-version` or source patch is needed. No npm package/lock, Rust crate record, browser lock, Ubuntu requirement or core pin changes.
2. Raise the accepted version in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, the component and `--version` expectations in `scripts/test-integrations-runtime.py`, and the integrations inventory in `docs/operations.md`. Run `./scripts/test-focused.sh --area go --go-package ./internal/host` (includes `TestIntegrationsClosurePinsTools`).
3. On each native target, follow [the archive recipe](../../docs/operations.md#build-and-verify-runtime-archives-development-releases) and [package checks](../../TESTING.md): `scripts/build-profile-runtime.sh --target TARGET integrations OUT`, `python3 scripts/test-integrations-runtime.py OUT CORE_RUNTIME`, and `scripts/test-glab-interop.sh` with the absolute packaged `payload/runtime/bin/glab` path. Pair the rebuilt integrations archive with matching core and run `runtime-release manifest` for the corresponding Ubuntu platform to verify closure and generate fresh release metadata.

Research check at `30269c0da`: `OH_GLAB_BINARY` pointing to the verified amd64
member, `go test -count=1 -v ./internal/nativegitlab -run '^TestShippedGlab'`
passed both synthetic login directions, including rejection after disconnect.
No arm64 execution, full notice regeneration, profile build, manifest or live
GitLab test is claimed here.

## Product reach and separate proposals

`internal/host/integrations_linux.go` registers the tool. Settings and project
selection (`web/src/app/gitlabSettings.tsx`, `web/src/app/gitlab.ts`) use
`internal/daemon/integrations/gitlab_linux.go` and `internal/nativegitlab/`
for connection lifecycle, shared `glab-cli/config.yml`, identity and project
reads. `internal/daemon/forges_linux.go`, `internal/daemon/gitlab_clone_linux.go`
and `internal/cli/gitlab_linux.go` use those logins for origin matching, clone
and Git credentials. These paths do not parse glab's terminal tables.

- [Analytics query flags](https://gitlab.com/gitlab-org/cli/-/blob/v1.141.0/docs/source/analytics/query.md) could support a read-only project summary. Use fixed project-scoped queries, structured results, explicit truncation and server capability checks (GitLab 18.7+, analytics 19.1+). The command is experimental; keep it out of the connection check.
- [Re-request review](https://gitlab.com/gitlab-org/cli/-/blob/v1.141.0/docs/source/mr/update.md) targets existing reviewers and can clear approval. A product action would need a separate write-authority decision, reviewer selection and explicit confirmation. Do not broaden today's read-only connector for the bump.
