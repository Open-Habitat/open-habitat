Verdict: safe-to-bump

Raise both integrations pins together. The [release notes](https://github.com/openclaw/gogcli/releases/tag/v0.51.0) give a reason not to wait: on 0.50.1, editing a recurring Calendar event with `--scope future` could remove that occurrence and all later ones. The fix prevents further loss, not recovery. The breaking change is outside Habitat's integration: `gmail watch serve --verify-oidc` now refuses startup without **both** `--oidc-email` and `--oidc-audience`. Mention this to operators running their own listeners; Habitat starts none.

## Installability and provenance

[GitHub release metadata](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.51.0) showed a stable, non-immutable release published 2026-12-24 00:10 UTC, only about three hours old and still [latest](https://api.github.com/repos/openclaw/gogcli/releases/latest) at inspection. Same repository and automation publisher as [0.50.1](https://api.github.com/repos/openclaw/gogcli/releases/tags/v0.50.1); no maintainer handoff apparent. GitHub marks tag and commit verified. Both candidate binaries embed clean revision `c1bfbaa73f6cc3a2f24994fa4a3c7682b70fbc35`. Downloaded archives matched both GitHub asset digests and [checksums](https://github.com/openclaw/gogcli/releases/download/v0.51.0/checksums.txt). These are same-publisher integrity checks, not independent provenance: the [signing manifest](https://github.com/openclaw/gogcli/releases/download/v0.51.0/SIGNING-MANIFEST.json) covers Darwin only; no Linux build attestation verified. npm signatures, attestations, lifecycle scripts and engines do not apply.

Measured bytes for `gogcli_0.51.0_linux_<arch>.tar.gz` and member `./gog` (not the whole Habitat archive):

| Target | Download old → new | ELF old → new | New archive SHA-256 |
|---|---:|---:|---|
| linux-amd64 | 15,182,123 → 15,209,878 | 45,686,944 → 46,022,816 | `a4cef832a452d8f1c89499545da26f748bcf346614be06ff1a993983675353ef` |
| linux-arm64 | 13,667,440 → 13,723,810 | 41,877,664 → 42,139,808 | `746d5f73952d3fd4a25ea4b058cde6c4337231476512e3b90dc4c13a29c0a7c9` |

`file` and `go version -m` on all four downloads show static Go binaries, not Node addons. No new system runtime or install hook. [go.mod](https://github.com/openclaw/gogcli/blob/v0.51.0/go.mod) declares Go 1.26.0 for source builds; releases use Go 1.27.5, independent of Node 22.24.0 in `runtime/core/artifact-lock.json`. The [19-commit comparison](https://github.com/openclaw/gogcli/compare/v0.50.1...v0.51.0) leaves go.mod, go.sum, licence and release workflow untouched. All 57 embedded dependency records including sums matched across versions and targets. Regenerating notices in scratch from both candidate binaries changed only three main-module version references: MIT and all bundled licence texts unchanged.

## Bump and proof

- In `runtime/profiles/integrations/artifact-lock.json` replace both download names, URLs and hashes and both tool versions and archive references. Keep `./gog`. Regenerate the adjacent `gog-THIRD-PARTY-NOTICES` with `python3 scripts/go-binary-notices.py generate --out NOTICE AMD64_BINARY ARM64_BINARY` using the extracted binaries. No source patch, npm package-lock, browser lock, Rust crate/licence record or core pin change.
- Update the verifier in `internal/host/integrations_linux.go`, both fixture maps in `internal/host/integrations_linux_test.go`, both expectations in `scripts/test-integrations-runtime.py` and the Integrations list in `docs/operations.md`.
- Per `TESTING.md`, run `python3 scripts/test-profile-runtime-build.py`, `go test ./internal/host -run 'TestMergeIntegrationTools|TestIntegrationsClosure'` and `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations` for notice binding, release pins and synthetic Google flows. On **each native architecture**, run `./scripts/build-profile-runtime.sh integrations NEW_PROFILE`, then `python3 scripts/test-integrations-runtime.py NEW_PROFILE CORE_RUNTIME`. Pair the fresh integrations archive with matching core and run `runtime-release manifest` for the corresponding Ubuntu platform per `docs/operations.md` § Build and verify runtime archives. These are bump checks, not performed here; version smoke and fixtures don't prove live Google behaviour.

## Product impact

`internal/daemon/integrations/google_linux.go` owns consent, sets credentials, imports the grant, reads `auth list` scopes, checks Gmail labels, calendars and contacts, and exports refresh material for grant changes. `google_files_linux.go` also depends on native keyring naming. Neither the file layout nor these noninteractive JSON contracts changed in the [diff](https://api.github.com/repos/openclaw/gogcli/compare/v0.50.1...v0.51.0). The new `auth add` chooser is not Habitat's login; [automatic reauthorization](https://github.com/openclaw/gogcli/blob/v0.51.0/internal/googleauth/reauth.go) better preserves narrow grants. The generated Google skill exposes native commands directly, so agents get the Calendar fix and Gmail batch splitting with partial progress. Check completed IDs before retrying. Ordinary Drive file sync remains on rclone.

## Separate proposals

Prioritize the [Gmail query preview](https://github.com/openclaw/gogcli/blob/v0.51.0/docs/gmail-workflows.md): teach the Google skill to cap selection, show affected messages and verify IDs before applying label changes under write access. For [Sheets reconciliation](https://github.com/openclaw/gogcli/blob/v0.51.0/docs/sheets-reconcile.md) and [Docs sync](https://github.com/openclaw/gogcli/blob/v0.51.0/docs/docs-editing.md), add preview-first examples and conflict tests, keeping tab bindings private to each workspace. These commands need no new UI to invoke. Chat attachment downloads would instead need a deliberate service addition: API enablement, scopes, consent, access checks and safe file handling. None belongs in the pin change.
