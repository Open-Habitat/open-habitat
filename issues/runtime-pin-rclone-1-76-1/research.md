Verdict: needs-work

# rclone 1.76.0 → 1.76.1

Assessed 2026-12-10 against product revision `17cec5ad9`. **Recommend taking the security update after closing the embedded-GUI notice gap, not an unattended pin-only bump.** Both official Linux binaries are available and their downloaded hashes match GitHub's asset metadata. No product command-line adaptation was identified. The blocker is packaging: the binaries embed a changed JavaScript GUI, while the current notice generator inventories only Go modules. This is a pre-existing coverage gap exposed by the candidate, not an upstream licence change or evidence of compromise. [S1–S6; P1–P3]

## 1. Installability and upstream changes

### Compatibility

The tag comparison contains 133 commits. This is a substantial security/bug-fix patch, not merely a version string. Upstream tightens unauthenticated RC host/origin checks and served-path handling, and restricts git-annex remote syntax. FTP gains an explicit opt-in for PASV addresses differing from the control host. None of those interfaces is used by Habitat's managed cloud sync. Wrapped S3/Swift/FTP fast fingerprints can invalidate VFS cache entries once; Habitat does not use that mode. [S2, S3; P4]

Changes on Habitat's actual path include safer local-file/symlink reads and writes, config-value validation, redaction fixes, and expiry of empty bisync lock files when `--max-lock` is set. Habitat already passes `--max-lock 2m`, uses native config files and skips unsafe local entries rather than intentionally following links. Normal sync, JSON listings/stats and token-refresh interfaces remain available. Config validation rejects newlines, unsafe triple quoting and interpolation references; ordinary serialized OAuth tokens are compatible. Native regression tests should nevertheless cover refresh persistence, initial/resumed bisync and backup behavior before release. [S3, S4; P4]

`go.mod` still requires Go 1.26.0; release build configuration moves from Go 1.27.3 to 1.27.5. Both downloaded binaries embed `go1.27.5`, are static ELF executables for the expected CPU, and have identical normalized Go module inventories. The amd64 binary runs successfully on Ubuntu 24.04 and reports `v1.76.1`, static linking and no build tags. No Node engine, npm install hook, native Node module, FUSE library or Go compiler is required to run these binaries for Habitat's sync commands. The product's actual Node pin is **22.23.5** in `runtime/core/artifact-lock.json`; it need not change. The bundled GUI is precompiled, not rebuilt by Habitat's npm installation. [S4, S5; P1, P2; downloaded-artifact inspection]

### Supply chain and dependency/licence review

- GitHub's latest-release API returned `v1.76.1`, published **2026-12-09 20:24:19 UTC**, neither draft nor prerelease: roughly one day old at assessment. The repository and release publisher are the same as 1.76.0; the release page displays a verified signed tag. These observations do not prove an immutable release asset or constitute a comprehensive maintainer audit. No superseding stable release was reported by that endpoint. [S1]
- SHA-256 verification was performed on both downloaded ZIPs against the independent asset metadata. The asset set includes checksums and source/vendor archives but no separately named signature/provenance bundle. An unauthenticated GitHub artifact-attestation query for the amd64 ZIP digest returned HTTP 404; **no build provenance was verified**. A signed source tag is not a binary provenance attestation. [S1, S7]
- npm registry signatures/provenance are not the authentication mechanism for the shipped rclone ZIP. Habitat extracts a pinned binary; it does not install an npm package called rclone or execute upstream installation scripts. Embedded GUI dependencies do have an upstream npm lock, but their npm attestations were not independently verified and must not be presented as verified release-binary provenance. [S5, S6; P2]
- Go changes are bounded and identifiable: Filen SDK `0.0.39→0.0.42`, Internxt adapter `0.1.0→0.2.0`, FTP `0.2.4→0.2.5-0.20261123020948-2ec04ba41be0`, SFTP `1.13.11→1.13.13`, NFS `0.0.4→0.1.0`, NFS-client pseudoversion update, and OpenTelemetry `1.45.0→1.47.0`. `go.opentelemetry.io/otel/log` is the one added module path in `go.mod`; it is not an unexplained installer dependency. [S4]
- The repository's Go notice generator successfully regenerated candidate notices in scratch from **both** binaries, fetching module sources through the Go proxy/checksum database. Comparing notice sections by module path and licence filename showed unchanged existing dependency licence texts; the additional module has an Apache-2.0 licence. Go's new toolchain notice sections replace the old version's sections. rclone's MIT `COPYING` text is unchanged. Existing non-MIT dependency obligations still apply; the executable as a whole is not simply “all MIT.” [S4; P2; candidate notice generation and comparison]

### Blocking bundled-GUI coverage gap

`cmd/gui/gui.go` embeds `dist.zip`; `dist.tag` changes from **1.2.1 to 1.2.3**. The exact candidate `dist.zip` bytes were found inside the downloaded amd64 executable. Its five ZIP entries are an assets directory, JavaScript, CSS, an SVG and HTML: no licence/notice file. The JS/CSS/HTML contain neither a full MIT permission notice nor `@license`/`@preserve` markers. [S3, S5; downloaded-artifact inspection]

The GUI's own MIT licence remains unchanged. Its `1.2.1...1.2.3` npm lock comparison has no added package paths or changed licence declarations, but does update bundled libraries, including React Router, TanStack Query, Lucide, Zustand and the rclone SDK. This is a separate dependency graph from Go. `scripts/go-binary-notices.py` only follows Go build-info modules; its regenerated output has no rclone-web/React/React Router/Lucide notice sections. Both rclone tool records in `artifact-lock.json` retain only that Go notice file, and `integrations-runtime-build.py:add_tools` copies only the declared notice inputs. The general integrations `NOTICE` covers Habitat's adapter/wrappers, not this GUI. Therefore the current regeneration does **not** establish the complete bundled licence inventory required by the runtime packaging policy. [S5, S6; P1–P3]

**Required work:** retain the GUI's upstream licence and the applicable bundled dependency notices, tied reproducibly to the GUI revision/bytes embedded in each rclone release. Extend notice generation/verification and its regression coverage so a Go-module-only inventory cannot silently qualify this embedded bundle. Prefer retaining the official binaries and adding the missing evidence, rather than introducing a custom rclone build merely to remove an unused GUI. A licence-metadata diff is useful screening, not proof that all required notice text has been shipped. This additional packaging work is why the verdict is `needs-work`. [P2, P3; inference from the inspected artifacts]

### Both runtime targets

| Target | 1.76.0 ZIP bytes | 1.76.1 ZIP bytes | Change | Candidate executable bytes |
|---|---:|---:|---:|---:|
| linux-amd64 | 32,194,302 | 31,742,532 | −451,770 | 84,680,864 |
| linux-arm64 | 29,231,141 | 28,776,577 | −454,564 | 77,332,640 |

Sizes come from release metadata and extracted binaries. These are input sizes, not a measured final integrations archive delta. Each target has its own official ZIP and binary hash; no emulation or substituted architecture is needed. The arm64 ELF was inspected, **not executed**. [S1; downloaded-artifact inspection]

Verified candidate hashes:

```text
linux-amd64 ZIP:    76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31
linux-amd64 binary: 61cf690cecc327eb3d9cfa0fcb2555f1a068c580ab59ae2bbd87f15ddd9c2192
linux-arm64 ZIP:    3eef4b7ed3f71f9d8c37ab63939caafb35f61441819bb91c53b4ce5c1181c698
linux-arm64 binary: 80f1eda994a7488173c699743d6cfdb03b163ebd7ca39bb782cf0bd2bec889c0
```

## 2. Bump inputs and focused proof

After the notice gap is resolved:

1. Update both target ZIP filenames, URLs and input SHA-256s in `runtime/profiles/integrations/artifact-lock.json`; update both rclone tool versions, archive/member paths and **extracted executable** SHA-256s. Add the GUI notice inputs/bindings chosen by the packaging fix. Regenerate `rclone-THIRD-PARTY-NOTICES` from both official executables, not from `go.mod` alone. [P1, P2]
2. Change accepted rclone versions in `internal/host/integrations_linux.go`, the three version maps in `internal/host/integrations_linux_test.go`, and the pin/version assertions in `scripts/test-integrations-runtime.py`. Update the explicit rclone version in the Microsoft native qualification instructions in `TESTING.md`. [P3]
3. Rebuild integrations for **each native target**. The builder regenerates component/file digests and licence membership; produce fresh artifact descriptors, runtime manifest and manifest digest, and verify the complete core/integrations closure. Do not reuse the old integrations archive. An unchanged compatible core may be reused through the normal verifier. [P3]
4. No Habitat npm `package-lock.json`, browser lock, Node pin, Rust crate records, core agent-tool constants, web lock or Ubuntu requirements need changing for rclone. The GUI's upstream lock is evidence for its notice closure, not a reason to update Habitat's npm dependency tree. No carried rclone source patch exists: the builder copies the hash-pinned upstream executable. Its Microsoft scope patch and the core bridge patches are unrelated. [P1, P2]

Focused checks for the eventual implementation:

- `python3 scripts/test-profile-runtime-build.py`, plus coverage for the new embedded-GUI notice binding.
- `./scripts/test-focused.sh --area go --go-package ./internal/host` for exact tool-version acceptance, component membership and release closure; relevant named cases include `TestIntegrationsClosurePinsTools` and `TestMergeIntegrationToolsKeepsAppSections`.
- `OH_TEST_RCLONE=<candidate-binary> ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`. Inspect skips: `TestDropboxNativeBisync`, `TestDropboxNativeOAuthSecret` and `TestResumeWithNativeRclone` exercise the real binary. Add the documented disposable Microsoft runtime fixture and `OH_TEST_MICROSOFT_RUNTIME` for `TestMicrosoftSingleGrantNativeRuntime`; rclone alone cannot activate that test.
- `./scripts/build-profile-runtime.sh --target linux-amd64 integrations <fresh-output>` and the corresponding native arm64 build, followed by `python3 scripts/test-integrations-runtime.py <build-output> <core-runtime>` on each target and `runtime-release` manifest/verify over the complete release. These establish packaging and synthetic native behavior, not real provider consent or distinct-user installation isolation. [P3]

## 3. Product features touched

- **Dropbox sign-in, storage inventory and file synchronization:** `internal/daemon/integrations/dropbox_linux.go` owns rclone config, `about`/`size`, first synchronization, backups and later bisync.
- **Google Drive files and selected folders:** `google_linux.go` and `google_files_linux.go` manage grant/config state, `lsjson`/`size`, read-only mirrors and read/write bisync. Their commands intentionally exclude Google Docs and shortcuts. The shared Google-client warning change does not require adopting rclone's shared client: Habitat supplies its configured application.
- **OneDrive and SharePoint libraries:** `microsoft_files_linux.go` manages native rclone remotes, discovery and per-library sync; `microsoft_native_linux_test.go` covers token reload/rotation with the native Microsoft adapter.
- **Progress, recovery and local safety:** `passes_linux.go`, `resume_linux.go`, `progress_linux.go` and the provider recovery paths depend on bisync state, locking, output and local backend behavior. The empty-lock and local symlink fixes matter here.
- **Runtime activation/verification:** `internal/host/integrations_linux.go` publishes executable paths and checks exact tool versions; `scripts/integrations-runtime-build.py` assembles the tool and notices. No browser contract or new authenticated service is introduced by this pin. [P2–P4]

## 4. New capabilities — proposals only

This patch primarily fixes existing functionality. Its new FTP PASV trust option and additional Leviia S3/WebDAV presets could support future provider integrations, but do not add a Habitat connector automatically. Such work needs provider configuration/credential lifecycle, catalog and file-selection UI, permission boundaries, native compatibility tests and, for FTP, an explicit security decision about trusting a server-supplied data address. **Do not add them in the bump.** [S2, S3; P4]

The embedded GUI update is not a proposal to expose rclone's RC server. Integrating a web control surface would require a separate authority/isolation design; loopback alone is not a multi-user authorization boundary. Retain its licences even while it remains unused by managed product flows. [S5; P3, P4]

## 5. Evidence and limits

Completed: both ZIP downloads and digest checks; executable size/ELF/module inspection; amd64 `version`; full candidate Go notice generation using both binaries with module checksum verification; comparison of notice texts; embedded GUI byte/membership inspection; GUI source-lock/licence comparison; upstream release/compare/build-config review. No pins or generated product inputs were modified.

Attempted `OH_TEST_RCLONE=<candidate> timeout 300 ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`: **blocked**, exit 124 while waiting for the shared Go test lock; no test result is claimed. No arm64 execution, runtime archive rebuild, release closure verification, Microsoft native fixture or live-provider workflow was performed. These remain implementation acceptance, not evidence supplied by this research.

Report checks: `git diff --check` and `python3 scripts/validate-project-view.py`. No issue metadata changed. No decision was requested from the conductor and no timeout/default decision was taken.

## Sources

Upstream sources were read on 2026-12-10. URLs are exact reproducible references; API metadata and downloaded bytes were inspected directly.

- **S1 — release status, publisher, assets and sizes:** `https://api.github.com/repos/rclone/rclone/releases/latest`; `https://api.github.com/repos/rclone/rclone/releases/tags/v1.76.0`; signed-tag display: `https://github.com/rclone/rclone/releases/tag/v1.76.1`.
- **S2 — release notes:** `https://rclone.org/changelog/#v1-76-1-2026-12-09`; fixed-tag copy: `https://raw.githubusercontent.com/rclone/rclone/v1.76.1/docs/content/changelog.md`.
- **S3 — complete source comparison:** `https://api.github.com/repos/rclone/rclone/compare/v1.76.0...v1.76.1` (including config, local backend, bisync, workflow and GUI changes).
- **S4 — Go inputs and licence:** `https://github.com/rclone/rclone/blob/v1.76.1/go.mod`; `https://github.com/rclone/rclone/blob/v1.76.1/.github/workflows/build.yml`; `https://github.com/rclone/rclone/blob/v1.76.1/COPYING`. Module source/checksum endpoints used by the product generator: `https://proxy.golang.org` and `https://sum.golang.org`.
- **S5 — embedded GUI:** `https://github.com/rclone/rclone/blob/v1.76.1/cmd/gui/gui.go`; `https://raw.githubusercontent.com/rclone/rclone/v1.76.1/cmd/gui/dist.zip`; `https://raw.githubusercontent.com/rclone/rclone/v1.76.1/cmd/gui/dist.tag`; corresponding `v1.76.0` tag file.
- **S6 — GUI licence and dependency diff:** `https://raw.githubusercontent.com/rclone/rclone-web/1.2.3/LICENSE`; `https://api.github.com/repos/rclone/rclone-web/compare/1.2.1...1.2.3`; `https://raw.githubusercontent.com/rclone/rclone-web/1.2.3/package-lock.json` and corresponding `1.2.1` lock.
- **S7 — attestation availability probe:** `https://api.github.com/repos/rclone/rclone/attestations/sha256:76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31` (HTTP 404; not proof of global absence).
- **P1 — product pins:** `runtime/core/artifact-lock.json`, `runtime/profiles/integrations/artifact-lock.json`, `runtime/profiles/integrations/rclone-THIRD-PARTY-NOTICES`, `runtime/profiles/integrations/NOTICE`.
- **P2 — product builders:** `scripts/go-binary-notices.py`, `scripts/integrations-runtime-build.py`, `scripts/build-profile-runtime.sh`.
- **P3 — acceptance/policy:** root `AGENTS.md`, `runtime/core/AGENTS.md`, `runtime/profiles/AGENTS.md`, `TESTING.md`, `docs/operations.md` (Build and verify runtime archives), `internal/host/integrations_linux.go`, `internal/host/integrations_linux_test.go`, `scripts/test-integrations-runtime.py`.
- **P4 — product integration paths:** the files named in section 3 under `internal/daemon/integrations/`, with `dropbox_linux_test.go`, `resume_linux_test.go` and `microsoft_native_linux_test.go` providing the native test entry points.
