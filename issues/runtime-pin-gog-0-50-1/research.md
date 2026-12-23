Verdict: safe-to-bump

Take 0.50.1 rather than 0.50.0. It stops a blank account argument from silently selecting a default for destructive Drive operations. The 0.50 series also stops replaying certain Gmail writes after a server error, reducing duplicate sends and drafts. Neither fix requires an adapter change.

## Compatibility and distribution

The [0.50.0 notes](https://github.com/openclaw/gogcli/releases/tag/v0.50.0), [0.50.1 notes](https://github.com/openclaw/gogcli/releases/tag/v0.50.1) and [42-commit comparison](https://github.com/openclaw/gogcli/compare/v0.49.0...v0.50.1) do change some scripts:

- Missing or blank arguments generally exit 2 unless explicitly allowed. Omit an optional value to use a default; never substitute a default for a required identity. Habitat passes a concrete home and explicit address for service probes, and uses `-` for stdin, not an empty string.
- Repeat `--attach` per file and Forms `--option`/`--correct` per value; commas are literal. Gmail `search --newest` rejects incomplete cursors and stops on repeated page tokens. Habitat neither constructs these lists nor stores these cursors. The generated skill delegates syntax to `--help`.
- After an ambiguous Gmail 5xx, check delivery before retrying. Rate-limit and authentication retries remain. Contacts now prioritizes exact email matches; Sheets quotes whole-tab references. These affect agent commands, not the daemon's JSON readers.

[GitHub release metadata](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.50.1) showed the latest stable release at 2026-12-23 01:32 UTC, about 101 minutes after publication (2026-12-22 23:50:47 UTC). Same repository, automated publisher and verified tag signer as [0.49.0](https://github.com/openclaw/gogcli/releases/tag/v0.49.0); no evident handoff. The unchanged [release workflow](https://github.com/openclaw/gogcli/blob/v0.50.1/.github/workflows/release-unified.yml) requires signed tags. Both candidate binaries report clean revision `3fa2b2974ce9a65d6cce5a7f578119b559e51a0a`, matching the tag. The release is not marked immutable. GitHub's repository attestation lookup returned 404 for both archive digests: no independently verified build provenance. Tag verification and matching checksums do not prove how the binaries were built.

Downloaded both versions for both targets and verified `checksums.txt`; candidate SHA-256s also match GitHub asset metadata. Each `gogcli_0.50.1_linux_<arch>.tar.gz` contains only `./gog` besides the directory. Sizes in bytes, old → new, are for the upstream download and extracted executable, not the recompressed profile.

| Target | Archive | Static ELF | Candidate archive SHA-256 |
| --- | ---: | ---: | --- |
| linux-amd64 | 15,100,438 → 15,182,123 | 45,437,088 → 45,686,944 | `cf1607e54111459a5c5724c6e4e23dcf90d741ef60040b4d34e49792a06c4308` |
| linux-arm64 | 13,595,155 → 13,667,440 | 41,615,520 → 41,877,664 | `158d497866baa8a915fda5266edc64c227260478e3eb6509f5c4d5ac81a16f83` |

`file` and `go version -m` confirm target-specific static Go builds, CGO disabled. [go.mod](https://github.com/openclaw/gogcli/blob/v0.50.1/go.mod) still requires Go 1.26 to build; embedded Go moves 1.27.4 → 1.27.5. No host Go, npm engines, native Node addons, install scripts, npm registry signatures or npm attestations apply. Upstream documentation and tracking-worker Node changes do not affect `runtime/core/artifact-lock.json`'s Node 22.24.0.

[MIT](https://github.com/openclaw/gogcli/blob/v0.50.1/LICENSE) is unchanged. The same 57 dependency paths are linked; 24 versions changed, including Google clients, MCP, JOSE, networking and telemetry. Generated a scratch notice from both binaries with `scripts/go-binary-notices.py` and checked it against each. Compared with `runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES`, only versions, module sums and corresponding headings changed, not licence bodies. No new supplement needed.

## Product paths and evidence

`internal/daemon/integrations/google_linux.go` owns OAuth and imports credentials and grants into gog's file keyring (`googleLogin.Commit`). `googleGrant` reads scopes via `auth list`; `CheckGrant` probes Gmail labels, calendars and contacts. `googleExportRefresh` reads the token for revocation; removal depends on `googleTokenNames`. `Skill` exposes Gmail, Calendar, Contacts and online Drive, Sheets, Docs and Slides. Ordinary Drive sync and its probe use rclone, not gog. `web/src/components/ServerIntegrations.tsx` covers API enablement.

On amd64, using synthetic data and a disposable file keyring, 0.50.1 read a 0.49.0 grant, accepted `auth credentials set - --insecure` and `auth tokens import -`, and retained the two expected key filenames, `auth list` scopes and piped `auth tokens export` token-then-summary JSON. The [keyring diff](https://github.com/openclaw/gogcli/blob/v0.50.1/internal/secrets/file_keyring_safe.go) only removes an unused constructor. No live Google calls or arm64 execution were tested.

## Bump checklist

1. In `runtime/profiles/integrations/artifact-lock.json` replace both download filenames, URLs and hashes and both tool versions and archive references. Keep `./gog`. Regenerate `gog-THIRD-PARTY-NOTICES` with `python3 scripts/go-binary-notices.py generate --out NOTICE AMD64_BINARY ARM64_BINARY`; run `check NOTICE BINARY` for each. No gog source patch, npm package lock, browser lock, Cargo/crate record, core pin or Ubuntu requirement changes.
2. Match the accepted version in `internal/host/integrations_linux.go`, both fixture maps in `integrations_linux_test.go`, both expectations in `scripts/test-integrations-runtime.py` and the integrations inventory in `docs/operations.md`.
3. Run `python3 scripts/test-profile-runtime-build.py`, `go test ./internal/host -run 'TestIntegrationsClosurePinsTools|TestRelease(PlatformPackages|ExecutableArchitecture|NPMLockCPU)'` and `go test ./internal/daemon/integrations -run TestGoogle`. These cover notice binding, closure and adapter behavior, not real provider consent.
4. Per `TESTING.md` and `docs/operations.md` (Build and verify runtime archives), on each matching architecture run `scripts/build-profile-runtime.sh --target TARGET integrations NEW_OUTPUT`, then `python3 scripts/test-integrations-runtime.py NEW_OUTPUT CORE_RUNTIME`. Verify the fresh archive and descriptor with same-target core via `runtime-release manifest --platform ubuntu-24.04-<arch>` and both descriptors. These are bump-time checks, not results from this research.

## Optional follow-up, not part of the bump

[0.50.0](https://github.com/openclaw/gogcli/releases/tag/v0.50.0) adds recent-first Chat spaces and stable sender identifiers. Supporting Chat would require choosing scopes and consent levels, enabling the API, mapping grants, adding a service probe and skill guidance, and testing restricted grants and sender JSON. Do not silently widen existing grants. The new `--gmail-scope modify` needs no product feature: Habitat already requests `gmail.modify` without settings scopes in `googleScopes` and does not use `gog auth add`.
