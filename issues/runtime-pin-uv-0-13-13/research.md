Verdict: safe-to-bump

# uv 0.12.13 → 0.13.13

Assessed on 2026-12-04 against repository commit `9159eae113f222449015b5ef26cfea03f9e6c427`. This is a mechanical **optional-profile** update, not a Node/Pi update. Upstream changes user-facing Python workflows, but no Habitat adapter consumes the affected commands or output formats. Preserve native behavior rather than adding compatibility wrappers. The bump still needs regenerated crate records and two verified profile archives; this research is not release qualification.

## 1. Installability and upstream changes

### Identity, age and integrity

The GitHub API reports 0.13.13 as the latest stable release, published **2026-12-04 15:28:05 UTC**, not draft or prerelease, and immutable. It is less than a day old at assessment. Its commit is `f213d1e48907decaf429002021f5f8a0c282c074`. PyPI also publishes 0.13.13; none of that version's listed distributions is marked yanked. These are point-in-time observations, not a promise about subsequent releases. [U1–U3]

Downloaded the two GNU/Linux archives and the release's `source.tar.gz`; all three SHA-256 values match GitHub's asset metadata:

| Target/input | Compressed bytes, 0.12.13 → 0.13.13 | Candidate SHA-256 |
| --- | ---: | --- |
| linux-amd64 / `uv-x86_64-unknown-linux-gnu.tar.gz` | 19,391,575 → 17,316,400 | `f5721ccf97321af0b405ca7d615a830a332848e3dfb293bcd93e95c829ab37a9` |
| linux-arm64 / `uv-aarch64-unknown-linux-gnu.tar.gz` | 18,581,057 → 16,264,870 | `0fde2c32458c8679c6abfd391a99a3c313527d777859ac2331aa9882bff0aa9e` |
| `source.tar.gz` | 8,767,904 → 9,130,326 | `4c1260c6f912878a9bf7433ae359925b5707f3108bcd36abc80f074a7429d3e8` |

Both archives still contain regular `uv` and `uvx` files under the expected target prefix. Uncompressed `uv`/`uvx` sizes are respectively 38,980,848/331,352 bytes on amd64 and 32,711,696/297,680 on arm64. These are **not** final Habitat archive sizes: Habitat additionally retains the source archives and notices. [U1, U4; downloaded-archive inspection]

The repository remains `astral-sh/uv`. Release publication identity changed from the earlier automation bot to the release bot. Source attribution also changed: the MIT notice adds OpenAI and extends the Astral copyright year; Cargo authors now include both organizations. The Apache licence text is byte-identical and the MIT permission terms are unchanged. Do not describe this as “no maintainer changes”: the observable attribution and automation changes are real, although these artifacts do not establish the complete ownership history. The release-workflow diff introduces metadata-derived release tags, refuses republishing an existing release, and adds a release-artifact test job. [U1, U4, U7]

The release advertises GitHub artifact attestations. **Cryptographic attestation verification was not completed:** the available `gh` lacks `attestation`; attempts for both binaries and source stopped at command dispatch. Matching downloaded digests proves agreement with the release metadata, not build provenance. Verify the three artifacts using a supported `gh attestation verify FILE --repo astral-sh/uv` during the bump. npm registry signatures, npm provenance, Node engines and npm lifecycle scripts are **not applicable**: Habitat downloads native release assets, not an npm uv package. Its builder does not run the upstream shell installer or compile the retained crates. [U1; `scripts/build-profile-runtime.sh`, `scripts/download-profile-inputs.py`, `scripts/uv-runtime-build.py`]

### Runtime requirements and targets

The official GNU targets require glibc 2.17 (x86_64) and 2.28 (aarch64); downloaded ELF version requirements agree. ELF machine headers identify x86-64 and AArch64 respectively. These baselines fit the product's Ubuntu 24.04 target. No Node ABI, native Node addon or npm optional dependency is involved; the actual core lock pins Node **22.23.5**, which need not change. Rust's source-build minimum rises from 1.96.0 to 1.98.0, irrelevant to the prebuilt-profile build. PyPI's `Requires-Python >=3.8` applies to its Python packaging route, not execution of these standalone binaries. Python is needed for Python workloads, not `uv --version`. [U3, U7, U8; `runtime/core/artifact-lock.json`, `runtime/profiles/AGENTS.md`]

### Compatibility across the entire interval

Reviewed 0.12.14–0.12.24 as well as 0.13.0–0.13.13, not just the candidate patch notes. The important stable changes are: [U5, U6]

- **Default managed Python becomes 3.15.** Unversioned `uv python install`, and workflows without a suitable installed interpreter, can select/download it. Compatible installed interpreters remain eligible. Habitat's separate Python profile remains pinned to `3.14.4+20260414`; raising uv neither upgrades that archive nor existing environments. Explicit project Python pins still control selection.
- Included constraints now enforce `--require-hashes` and reject editable requirements. Requirement-file constraint/override/exclude/build-constraint option values are single paths, rather than space-separated path lists. Malformed options are rejected more strictly. Existing project inputs relying on permissive parsing may require repair.
- New Python ≥3.10 virtual environments omit the distutils startup patch. Old environments are not automatically rewritten.
- The default tar implementation becomes `tar-codec`, with stricter validation and different possible sdist bytes. `UV_LEGACY_TAR_BACKEND=1` is the upstream escape hatch. Hard-link/full-length tar-name regressions were fixed in 0.13.1. `uv build --clear` now refuses output directories containing its source.
- Windows ARM64 prefers native Python; this does not change either supported Habitat target.
- Cache formats change; some dependencies will be downloaded or rebuilt again. Existing versions may share the cache safely. Account storage can temporarily increase after upgrade.
- Earlier patches change error presentation and classification of exit codes, verify index-supplied distribution hashes, and persist additional workspace/group information in locks. Later patches tighten lock validation. Preview requirements recorded in a lock must remain enabled even with `--frozen`; frozen is not permission to ignore preview compatibility.

None of these needs a Habitat protocol/schema change: no product uv output parser, uv-build dependency or product-managed uv project lock was found. They are relevant to the person's native projects and should be mentioned in upgrade communication, not silently compensated for. Source searches and the builder show no carried uv source patch. [R1–R4]

The interval also contains useful fixes for credential redaction, owner-only credential files, safe uninstall/build/active-script paths, archive validation and trusted-publishing credential requests. Updated managed-Python download metadata does **not** update Habitat's separately locked Python payload. [U5, U6; `runtime/profiles/python/artifact-lock.json`]

### Bundled dependency/licence review

Compared the exact released source archives (the baseline source also matches the checked-in lock digest): 745 common files changed, 340 were added and 184 removed. Inspected Cargo manifests/locks, licence files and release workflow changes. This is a scoped packaging/compatibility review, not a line-by-line audit of every changed Rust function. [U7]

The registry Cargo graph decreases from **682 to 654 package/version identities**, with no Git-sourced packages in the candidate lock. Of these, 519 retain the existing name/version/checksum identity. Downloaded all **135 new or changed crate artifacts**, checked each against the released Cargo.lock checksum, and read its packaged Cargo.toml licence declaration. All succeeded; no missing declaration or newly introduced licence expression was found relative to the existing lock's expression set. This full lock includes build/test/platform dependencies and is not an exact statement of which crates link into each executable. [U7, U9; `runtime/profiles/uv/artifact-lock.json`]

There are 15 new crate names: `astral-html`, `astral-ini`, `astral-mail-headers`, `asyncband`, `bytemuck_derive`, `chacha20`, `compression-codecs`, `compression-core`, `font-types`, `harfrust`, `libyaml-rs`, `rand_pcg`, `read-fonts`, `skrifa`, `yaml_serde`. They cover parsing, compression, cryptography and font/SVG support; corresponding removals include the former HTML/INI/mail parsers, serde_yaml/unsafe-libyaml, rustybuzz/ttf-parser and CycloneDX helpers. This is meaningful dependency churn, not a new installer or unexplained executable download path. [U7, U9]

Notable licence-record changes: `zstd` 0.14.0, `zstd-safe` 8.0.0 and `zstd-sys` 2.1.0+zstd.1.5.7 declare **BSD-3-Clause**, replacing their earlier MIT/MIT-or-Apache declarations. Preserve the actual new declarations and notices. Existing MPL-2.0 and alternative LGPL expressions remain in the full graph, so retaining whole source archives still matters. Some crates supply their declaration without a separately named licence file; the builder retains their Cargo.toml and complete archive, and this review does not certify every embedded third-party notice independently. Do not replace the per-crate record with uv's umbrella MIT-or-Apache licence. [U9; `scripts/uv-runtime-build.py`]

## 2. Bump scope and proof

Update **only** `runtime/profiles/uv/artifact-lock.json` as the checked-in uv packaging input: version, both target URLs/digests, source URL/digest, and the complete released Cargo registry graph with URL, filename, checksum and exact packaged licence declaration. Preserve target prefixes. The builder checks equality against Cargo.lock and rejects Git dependencies, missing declarations, checksum mismatches and declaration mismatches. It does not impose the core Rust-tools licence allowlist; review this profile's declarations explicitly. [R1]

Rebuild `uv.tar.gz` and generated `artifact.json` for **both** targets. This regenerates the embedded artifact lock, `sources/*`, `licenses/*`, file ownership/modes/digests, component version, archive size/digest and expanded-size inventory. Regenerate the consuming release manifest and its digest pin. There is no separate checked-in uv NOTICE generator, and `scripts/rust-tool-lock.py` is the core-tools format, not a ready-made uv-profile updater. [R1, R3]

No uv-driven changes are needed to core/integrations/web package-lock files, browser-lock.json, Python/browser artifact locks, generated contracts or core version constants. The release verifier's Node/Pi/core-tool pins do not include a hardcoded uv 0.12.13 requirement. The uv profile's declared requirement stays `native-build`; Python requires uv and the browser profile requires Python. Keep those dependency closures in release verification. [R1–R3]

Focused proof for the subsequent bump:

1. Verify upstream attestations and freshly regenerated checksum/licence records, then run `python3 scripts/test-profile-runtime-build.py`, `python3 scripts/test-python-runtime-build.py` and `python3 scripts/test-browser-runtime-build.py` for profile/dependency packaging regressions.
2. Build each target using `scripts/build-profile-runtime.sh --target linux-amd64 uv NEW_ABSOLUTE_OUTPUT` and its `linux-arm64` counterpart. These are fetch/inventory builds and may run on either architecture; they do not prove the binaries execute on arm64.
3. Run focused `./scripts/test-focused.sh --area go --go-package ./internal/host`. Relevant coverage includes `TestReleaseClosureInventory`, `TestReleaseOptionalClosureRequiresLocks`, `TestReleaseExecutableArchitecture`, `TestReleasePlatformPackages` and `TestHostReleasePlatform`. Write/verify manifests containing the real new optional archive and its required profiles for each target, not merely a core-only manifest.
4. On each native target, use a disposable HOME/cache and the built profile to run `uv --version`, `uvx --version`, offline venv creation against the explicit Python-profile interpreter, and a small frozen project/PEP 723 workflow. Include a missing-hash constraint refusal and one ordinary local wheel install. Do not download or change an installed person's Python or project lock to test this.

These establish packaging and native workflow compatibility, not mapped-user isolation or a real installation upgrade. `TESTING.md` explicitly notes that profile native workflows lack mapped-user repository acceptance tests. No whole browser suite is warranted for a uv-only pin. [R3]

## 3. Product features touched

- **Optional native Python tooling:** `scripts/download-profile-inputs.py`, `scripts/uv-runtime-build.py`, `scripts/profile-runtime-build.py` and `scripts/build-profile-runtime.sh` fetch and seal the executable/source closure. The resulting entry points remain `runtime/bin/uv` and `runtime/bin/uvx`.
- **Python and headless QA profile dependency closure:** `scripts/python-runtime-build.py` declares `requires=['uv']`; `scripts/profile-runtime-build.py` makes browser depend on Python. Frozen project-based QA workflows described in `docs/operations.md` inherit uv behavior only when using this profile.
- **Authenticated installation/upgrade:** `internal/host/release_closure_linux.go`, `internal/host/platform.go` and `internal/host/apply_generation_linux.go` inventory, validate and publish profile bytes. There is no new gateway, broker or credential authority.
- **Account storage display:** `internal/daemon/storage_breakdown_linux.go` classifies `.cache/uv`; cache-format churn changes usage, not that schema.
- **Native agent/terminal workflows:** these may invoke uv when available, but `internal/daemon/agent_path_linux.go` does not automatically append every optional profile's bin directory. The bump must not promise a new globally discoverable tool or change PATH policy. No direct daemon uv subprocess adapter was found.

## 4. Capability proposals, separate from the bump

| Upstream addition in this interval | Possible product support | Extra work required |
| --- | --- | --- |
| `uv pip install/sync --output-format json` and `--check` (0.12.18) | Read-only Python environment change preview | Opt-in own-user command adapter, versioned output validation, bounded execution and a UI that distinguishes preview from execution. |
| Read-only workspace metadata, later `--output-version`, and frozen-lockfile preview | Workspace dependency inspection without mutating an environment | Explicit preview consent, schema/version selection and tests proving no implicit sync or cross-workspace reads. |
| Proxy-index preview, now URL/environment configuration and portable lock URLs | Organization package mirror setup | Product decision about configuration ownership and credential storage; ordinary per-user uv configuration remains preferable to a new broker. |
| Build-dependency hash enforcement, wheel-variant preview and newer Pyodide targets | More reproducible builds or specialized Python projects | Project-specific opt-in instructions/tests; GPU/runtime discovery and variant policy are not implied by shipping the binary. |

These are proposals, not accepted work and not included in an automatic pin bump. Existing user-directed native commands already expose the capabilities without a Habitat UI. [U5, U6]

## 5. Evidence and limits

Completed: upstream release/PyPI metadata reads; full interval changelog reading; released-source comparison; both native downloads and SHA-256/ELF inspection; 135 changed-crate checksum/declaration checks; amd64 `uv` and `uvx` version checks; offline venv creation and `uv pip list` using an available Python 3.12 interpreter in disposable directories. `uvx` requires its sibling `uv`: the initial extraction used architecture-prefixed filenames and failed to find that sibling, and the proper adjacent executable layout passed. No source patches, pin changes or environment installations were made in the repository.

Not completed: cryptographic attestation verification (unsupported command), execution on arm64, native use against the locked Python 3.14 profile, full profile reconstruction, release-manifest qualification, exhaustive dependency/security audit or installed-account tests. These limitations do not reveal a product adaptation requirement; the normal bump checks above must still pass before shipping. The same-day release age warrants rechecking the latest release and any regression notices at implementation time.

Report validation: `git diff --check` and `python3 scripts/validate-project-view.py` passed. No issue metadata changed.

## Sources

Upstream sources, retrieved 2026-12-04:

- **U1:** [0.13.13 release](https://github.com/astral-sh/uv/releases/tag/0.13.13) and [release/asset API metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.13).
- **U2:** [GitHub latest release API](https://api.github.com/repos/astral-sh/uv/releases/latest).
- **U3:** [PyPI version metadata](https://pypi.org/pypi/uv/0.13.13/json).
- **U4:** [0.12.13 release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.12.13).
- **U5:** [0.13 series changelog at the candidate tag](https://github.com/astral-sh/uv/blob/0.13.13/CHANGELOG.md).
- **U6:** [0.12 series changelog at the candidate tag](https://github.com/astral-sh/uv/blob/0.13.13/changelogs/0.12.x.md).
- **U7:** [Baseline source archive](https://github.com/astral-sh/uv/releases/download/0.12.13/source.tar.gz), [candidate source archive](https://github.com/astral-sh/uv/releases/download/0.13.13/source.tar.gz), [comparison](https://github.com/astral-sh/uv/compare/0.12.13...0.13.13). Source-archive comparison was used because the web comparison did not load. Key files: `Cargo.toml`, `Cargo.lock`, `LICENSE-MIT`, `LICENSE-APACHE`, `.github/workflows/release.yml`.
- **U8:** [Tagged platform policy](https://github.com/astral-sh/uv/blob/0.13.13/docs/reference/policies/platforms.md).
- **U9:** Crates.io immutable package archives from `https://static.crates.io/crates/NAME/NAME-VERSION.crate`, selected and checksum-verified against U7's Cargo.lock; declarations from each archive's Cargo.toml. Examples: [zstd 0.14.0](https://static.crates.io/crates/zstd/zstd-0.14.0.crate), [zstd-safe 8.0.0](https://static.crates.io/crates/zstd-safe/zstd-safe-8.0.0.crate), [zstd-sys 2.1.0+zstd.1.5.7](https://static.crates.io/crates/zstd-sys/zstd-sys-2.1.0%2Bzstd.1.5.7.crate).

Repository sources at the assessed commit:

- **R1:** `runtime/profiles/uv/artifact-lock.json`; `scripts/uv-runtime-build.py`; `scripts/download-profile-inputs.py`; `scripts/build-profile-runtime.sh`; `scripts/profile-runtime-build.py`.
- **R2:** `runtime/core/artifact-lock.json`; `runtime/profiles/python/artifact-lock.json`; `scripts/python-runtime-build.py`; `internal/host/release_closure_linux.go`; `internal/host/platform.go`.
- **R3:** `runtime/core/AGENTS.md`; `runtime/profiles/AGENTS.md`; `TESTING.md`; `docs/operations.md` (runtime archives and headless QA browser assets); `scripts/test-profile-runtime-build.py`.
- **R4:** `internal/daemon/agent_path_linux.go`; `internal/daemon/storage_breakdown_linux.go`; `internal/host/apply_generation_linux.go`.
