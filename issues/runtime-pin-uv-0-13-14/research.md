Verdict: safe-to-bump

# uv 0.12.13 → 0.13.14

Assessed on 2026-12-10 against repository commit `17cec5ad9857ba9aee7c4f6febbffa4126b3c37d`.

The optional uv profile can be updated mechanically. There are upstream user-visible changes, but no Open Habitat caller, output parser, source patch or version-specific uv contract requiring adaptation was found. This is permission to prepare and test the lock update, **not evidence that the new complete runtime archives have already passed release verification**. Keep the separately pinned Python runtime unchanged.

## 1. Installability and upstream changes

### Release and requirements

GitHub identifies 0.13.14 as its latest stable, immutable release, published at **2026-12-10 15:16:26 UTC**: it is a same-day release with little soak time. The release tag resolves to `4cfccfead462cb297673f397d565449fd187d2e2`. PyPI exposes 19 distribution files, none marked yanked. These are point-in-time observations, not a guarantee against subsequently discovered regressions. [S1, S2]

Open Habitat installs the standalone Rust executables, not a Python wheel or npm package. There is **no Node engine requirement** and no Node native addon; the core's pinned Node **22.23.5** is unrelated. Upstream's source-build minimum changes from Rust 1.96 to **1.98**, but this profile does not compile uv. PyPI's `Requires-Python >=3.8` applies to its alternative packaging route, not to launching the standalone binary. [S2, S5; `runtime/core/artifact-lock.json`, `scripts/uv-runtime-build.py`]

### Compatibility changes across the entire interval

Reviewed the intervening 0.12.14–0.12.24 notes as well as 0.13.0–0.13.14, not just the candidate patch release. The main 0.13 transition changes are:

- Unpinned managed-Python downloads default to **3.15**, rather than 3.14; compatible installed interpreters remain usable.
- Included constraints now enforce hash requirements and reject editable requirements.
- Requirement-file path options no longer split a quoted value into multiple filenames.
- New Python ≥3.10 virtual environments omit the old distutils startup patch.
- The default tar implementation is stricter; generated source-distribution bytes can change. Some initial hard-link compatibility was restored in 0.13.1.
- `uv build --clear` refuses output directories containing its source.
- Windows ARM64 prefers native interpreters; this does not affect either Linux archive.
- Cache format changes can cause fresh downloads/builds without preventing old and new uv from sharing the cache. [S3]

The intervening 0.12 releases also tightened downloaded-package hash checking, corrected package-operation exit classification and frozen workspace selection, and repaired destructive/error cases. The candidate itself changes unknown configuration keys to warnings, improves `sync --check`, and adjusts several failure exit codes. Existing user scripts that parse diagnostics or distinguish exit 1 from 2 deserve attention, but the product does not do either. [S4, S1; repository search of `internal/`, `runtime/` and `scripts/`]

**Product consequence:** `runtime/profiles/python/artifact-lock.json` still pins CPython `3.14.4+20260414`; raising uv neither updates that interpreter nor forces every project to Python 3.15. Do not silently add an environment override or rewrite user `.python-version`/`uv.lock` files. Explicit project interpreter pins are the appropriate way to retain a chosen version. The cache accounting feature may report temporary growth after a cache-format transition. [`scripts/python-runtime-build.py`, `internal/daemon/storage_breakdown_linux.go`; S3]

### Supply chain and licences

- The upstream repository remains `astral-sh/uv`. The release publisher changes from the earlier Astral automation bot to the Astral releases bot. Source metadata adds Astral and OpenAI authorship, and the MIT notice adds OpenAI copyright alongside Astral's updated year range; **the declared licence remains `MIT OR Apache-2.0` and the MIT grant is unchanged**. This is an observed attribution/publishing change, not evidence of an unexplained repository transfer. [S1, S5, S6]
- Release workflow changes include separate release-artifact tests required before publication and a changed token-service action. GitHub's attestation API returned both release and SLSA provenance statements covering the downloaded target digests and source archive. The provenance names `astral-sh/uv`'s `.github/workflows/release.yml` and the tag commit above. **Signature/trust-chain verification was not completed:** the available `gh` lacks `attestation`. Payload inspection is not cryptographic verification. Run the upstream-documented `gh attestation verify FILE --repo astral-sh/uv` for both artifacts when preparing the bump. [S1, S6, S7]
- npm registry signatures, npm provenance and npm install scripts are **not applicable** to this profile. It fetches checksum-locked native/source/crate archives and copies the two executables; it does not execute upstream shell installers, Cargo build scripts or npm lifecycle hooks. No new runtime package-manager dependency is introduced. [`scripts/download-profile-inputs.py`, `scripts/build-profile-runtime.sh`, `scripts/uv-runtime-build.py`]
- Compared the released Cargo.lock with the checked-in crate inventory: **682 → 655 registry package/version records**, including **136 new or changed package/version/checksum identities** and **16 newly appearing crate names**. There are no Git-sourced packages in the candidate lock. Downloaded all 136 changed crate archives, verified each Cargo.lock SHA-256, and read its packaged Cargo.toml licence. No missing declaration or newly introduced licence expression was found. [S5, S8; `runtime/profiles/uv/artifact-lock.json`]
- Three existing crate families change declared terms: `zstd`, `zstd-safe` and `zstd-sys` now declare **BSD-3-Clause**, replacing their earlier MIT or MIT/Apache declarations. Preserve the actual new notices rather than copying the old licence fields. The new names comprise Astral HTML/INI/mail parsers, compression helpers, font libraries, YAML replacements, random-number helpers, `asyncband`, `bytemuck_derive` and `serde_ignored`; their declarations are MIT/Apache alternatives, MIT, Apache-2.0 or Zlib/MIT/Apache alternatives. These correspond to source dependency changes, not an unexplained installer payload. [S5, S8]

The source closure already includes mixed and alternative licences, including MPL options and vendored C notices. The builder retains whole source archives and extracted notices, and checks each crate declaration against the lock. It does **not** apply the core Rust tools' licence allowlist to uv. Retaining sources and notices remains necessary; this review is not a blanket relicensing of dependencies. [`scripts/uv-runtime-build.py`; `docs/operations.md`, runtime archive redistribution guidance]

### Both archive targets

Downloaded both official GNU/Linux archives and matched SHA-256 against GitHub release metadata. ELF inspection found the expected architectures and these maximum referenced GLIBC symbol versions. [S1; direct archive inspection with `file` and `readelf --version-info`]

| Target | Compressed bytes: old → new | New uv / uvx bytes | GLIBC symbols: uv / uvx |
| --- | ---: | ---: | --- |
| linux-amd64 | 19,391,575 → 17,687,260 | 39,917,176 / 331,456 | 2.17 / 2.16 |
| linux-arm64 | 18,581,057 → 16,578,280 | 33,429,128 / 297,784 | 2.28 / 2.28 |

These symbol requirements fit the Ubuntu 24.04 product baseline. They are static compatibility evidence, **not an arm64 execution test**. Both tar layouts retain the existing target prefix plus `uv` and `uvx`. There are no Node native modules or target-dependent npm installs. The common source archive grows from 8,767,904 to **9,135,677 bytes**; the complete product archive also contains every locked crate source and notices, so its final size cannot be inferred from binary sizes alone. [S1, S5; `scripts/uv-runtime-build.py`]

Verified candidate SHA-256 values:

```text
uv-x86_64-unknown-linux-gnu.tar.gz
7102a7a85acbd33cd847451ead0b1e955ce28029e17ddb6bcc2bbc35f8fa2595
uv-aarch64-unknown-linux-gnu.tar.gz
491d65a789c851fd4c05d7bcd053086bcfd0c949f4bacf80dff267da2d2b16bc
source.tar.gz
4a9527caa40470f663c0ed9a2d47a630e57c4c8d2c98af948e21f523bee53d3f
```

## 2. What the bump must regenerate and prove

**Tracked input:** regenerate `runtime/profiles/uv/artifact-lock.json`: version, both target URLs/digests, common source URL/digest, and the complete released registry crate inventory with archive URLs, filenames, checksums and actual licence declarations. Do not keep stale or removed crates. The builder compares the complete registry set with Cargo.lock and rejects Git dependencies and missing/mismatched licence declarations. No carried uv source patch exists in this build path. [`scripts/uv-runtime-build.py`]

**Generated release output:** rebuild both uv profile archives, their `artifact.json`, complete file/component digests and retained licence/source records, then the release manifest and its digest. Preserve `requires: [native-build]`; the Python profile still requires uv. The optional profile verifier checks the generic authenticated closure: no uv-specific `0.12.13` constant was found to raise in `internal/host`. [`scripts/profile-runtime-build.py`, `scripts/uv-runtime-build.py`, `scripts/python-runtime-build.py`, `internal/host/release_closure_linux.go`, `docs/operations.md`]

**Not part of this bump:** core/integrations npm package-lock files, browser lock/revision, Python artifact lock, core tool constants and generated browser contracts. uv is not the core Rust-tool lock format; do not assume `scripts/rust-tool-lock.py` regenerates this profile. [same build paths; `runtime/core/AGENTS.md`]

Focused acceptance for the implementation:

1. Verify upstream attestations and regenerate the full lock from released bytes.
2. Run `python3 scripts/test-profile-runtime-build.py` and `python3 scripts/test-python-runtime-build.py` for target selection, source-lock refusal and profile relationships.
3. Build with `scripts/build-profile-runtime.sh --target linux-amd64 uv NEW_ABSOLUTE_OUTPUT` and separately `--target linux-arm64`. These are file-inventory builders and may cross-package; that does not prove execution on the other architecture.
4. Exercise `uv --version`, `uvx --version`, offline venv creation and a small locked local-package install/check under disposable homes on **each native target**, including compatibility with the separately shipped interpreter.
5. Run the focused host tests through `scripts/test-focused.sh --area go --go-package ./internal/host`, including closure, optional-lock and ELF-platform cases. Assemble the selected profiles with the matching core/integrations and run `runtime-release manifest`/archive verification as documented. A generic unit-test pass alone does not qualify the actual candidate archives. [repository `TESTING.md`; named scripts and `internal/host/platform_linux_test.go`]

## 3. Product features and code paths

- **Optional Python tooling delivery:** `scripts/download-profile-inputs.py` → `scripts/uv-runtime-build.py` → `scripts/profile-runtime-build.py`; supplies uv/uvx with source/notices, not a new service.
- **Installation and upgrade selection:** `internal/host/runtime_payload_linux.go`, `internal/host/apply_generation_linux.go` and `internal/host/release_closure_linux.go` authenticate/inventory the archive and publish the selected profile runtime.
- **Python profile dependency:** `scripts/python-runtime-build.py` declares the uv prerequisite; its interpreter bytes remain independently locked.
- **User Python workflows:** projects using this optional binary receive upstream resolver, environment, tool, download and publishing changes. `internal/daemon/agent_path_linux.go` preserves personal tool precedence and does not add the optional uv profile to PATH; shipping a bump is not a new promise of automatic command discovery.
- **Storage view:** `internal/daemon/storage_breakdown_linux.go` accounts for `.cache/uv`. It does not interpret uv's internal cache formats or invoke uv to manage environments.

No gateway, authentication, browser protocol or Pi provider change is required by this pin.

## 4. Capabilities to consider separately

These are proposals, not changes needed for the bump:

- **Dependency-change preview:** newer `uv pip install/sync` supports JSON plans and `--check`. A product view would need an own-user command adapter, a pinned output schema and tests for no-write behavior and expected nonzero results. [S4]
- **Workspace environment inspection:** upstream adds schema-version selection to workspace metadata and develops manifest-free frozen-lock operations. A workspace UI would need bounded output parsing and explicit separation of read-only inspection from `--sync`; do not silently enable preview features. [S3, S4]
- **Publishing attestations:** 0.13.14 adds preview PyPI Publish attestations. Product assistance should initially be a user-owned CI recipe, not host-held publishing credentials or a new credential broker. [S1]
- **Proxy indexes / hardware-specific wheels:** new preview support could help enterprise or accelerator projects, but needs explicit user configuration, network/authentication policy and target-specific tests. Leave these opt-in upstream features alone during the bump. [S3]

## 5. Evidence and limits

Completed: source/changelog and targeted comparison review; GitHub/PyPI metadata checks; both binary and source digest checks; both-target ELF/layout inspection; all 136 changed crate archive checksum/licence checks; amd64 `uv --version`, `uvx --version`, offline venv creation with Python 3.12.3 and offline `pip list` (all exit 0); profile-builder tests **16 passed** and Python-builder tests **11 passed**. Smoke commands used a disposable HOME/cache and disabled Python downloads. These demonstrate the standalone binary, not an installed multi-user profile.

Not performed: full source-code audit of 1,174 intervening commits (GitHub's compare API caps its file list at 300); cryptographic attestation verification; arm64 execution; complete candidate profile builds/manifest verification; native tests with the locked Python profile; installed-host qualification. The comparison assessment used release notes plus actual released Cargo/source inputs, not a claim that the capped API diff was complete.

Report validation: `python3 scripts/validate-project-view.py` passed (16 pages), and `git diff --check` passed. No issue metadata changed.

No pin or lock was changed by this research. The normal focused build/verification work above remains the implementation's acceptance boundary. No product decision or adaptation was identified that requires `needs-work`, and the reviewed evidence gives no regression, yanking or unexplained supply-chain reason to `hold`.

## Sources

- **S1:** [Candidate release](https://github.com/astral-sh/uv/releases/tag/0.13.14), [release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.14), [previous release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.12.13), and [latest stable metadata](https://api.github.com/repos/astral-sh/uv/releases/latest). Asset bytes, publication identity, digests and sizes were checked directly.
- **S2:** [PyPI 0.13.14 metadata](https://pypi.org/pypi/uv/0.13.14/json).
- **S3:** [Tagged 0.13 changelog](https://github.com/astral-sh/uv/blob/0.13.14/CHANGELOG.md), including 0.13.0 migration notes and subsequent corrections.
- **S4:** [Tagged 0.12 changelog](https://github.com/astral-sh/uv/blob/0.13.14/changelogs/0.12.x.md), sections after 0.12.13.
- **S5:** [Released source archive](https://github.com/astral-sh/uv/releases/download/0.13.14/source.tar.gz), [Cargo.lock](https://github.com/astral-sh/uv/blob/0.13.14/Cargo.lock), [Cargo.toml](https://github.com/astral-sh/uv/blob/0.13.14/Cargo.toml) and [MIT notice](https://github.com/astral-sh/uv/blob/0.13.14/LICENSE-MIT).
- **S6:** [Version comparison](https://github.com/astral-sh/uv/compare/0.12.13...0.13.14), especially Cargo metadata, MIT notice and `.github/workflows/release.yml`.
- **S7:** [GitHub attestations for the amd64 digest](https://api.github.com/repos/astral-sh/uv/attestations/sha256:7102a7a85acbd33cd847451ead0b1e955ce28029e17ddb6bcc2bbc35f8fa2595); returned statements also name the arm64 and source digests.
- **S8:** crates.io source archives identified by S5's registry checksums; downloaded using `https://static.crates.io/crates/NAME/NAME-VERSION.crate` and inspected without running build scripts. Example changed licence records: [zstd](https://crates.io/crates/zstd), [zstd-safe](https://crates.io/crates/zstd-safe), [zstd-sys](https://crates.io/crates/zstd-sys); exact versions are those in the tagged Cargo.lock, not the registry's future latest.

Repository sources are named beside each product claim and refer to the assessed commit above.
