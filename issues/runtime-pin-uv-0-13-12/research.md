Verdict: safe-to-bump

# uv 0.12.13 → 0.13.12

Assessed 2026-12-02 against product commit `563fd5ed6d81e936eb5243e8a9206ce437250055`.

The optional native profile can be updated mechanically: no Habitat parser, version allowlist, source patch or Node interface needs adaptation. This is **not** a claim that upstream behavior is unchanged or that the resulting profile is release-qualified. Preserve the native-tool model: do not introduce a Python-version policy, enable previews, change people's projects, or upgrade the separately pinned Python archive in this bump. Packaging and native checks below remain necessary.

## 1. Installability and upstream changes

### Release identity and supply chain

GitHub's release and latest-release APIs both returned stable, non-draft `0.13.12`, published **2026-12-01 22:25:48 UTC**, immutable, at commit `093e301bd35d6fa65f4d3498389c8b13478cdd72`. It was less than one day old at inspection. No superseding release was returned; PyPI's version metadata reported no yanked files. This is a young release, not evidence of long production exposure. [U1–U3]

The repository remains `astral-sh/uv`; both source manifests retain the same repository and `MIT OR Apache-2.0` declaration. The publishing bot **did change**, from `astral-automations-bot[bot]` to `astral-releases-bot[bot]`. The release-workflow diff also changes dispatch from an explicit tag to the version in project metadata, adds existing-release refusal, and uses the Astral token-service action for publication. These are visible upstream release-engineering changes, not grounds to assert unchanged maintainers or a repository takeover. No comprehensive maintainer-access audit was performed. [U1, U4, U5]

GitHub returned two attestation bundles for the downloaded amd64 digest. Their subjects include both selected Linux archives and the source archive; the SLSA statement names the upstream release workflow and the commit above. **Bundle presence and matching subjects were inspected, but signatures were not cryptographically verified:** the available `gh` lacks `attestation verify`. Run that verification with a capable CLI before recording release provenance as verified. The published release documents the command. npm registry signatures, npm provenance and npm lifecycle scripts are **not applicable**: Habitat downloads native GitHub archives, not an npm package. Neither upstream installers nor crate build scripts run in the profile builder. [U1, U6; `scripts/download-profile-inputs.py`, `scripts/uv-runtime-build.py`]

### Compatibility, including the intervening releases

Read both the 0.12.14–0.12.24 notes and the complete 0.13.0–0.13.12 notes; do not assess only the final patch. Important compatibility changes are:

- Unspecified managed-Python downloads now select **Python 3.15**, rather than 3.14. Suitable installed interpreters remain eligible. The separately locked Habitat Python profile stays at `3.14.4+20260414`; raising uv does not update that interpreter or existing virtual environments. [U7; `runtime/profiles/python/artifact-lock.json`]
- Included constraints now enforce `--require-hashes`, reject editable requirements, and treat each file-option value as one path rather than splitting spaces. Affected projects must supply hashes, move editables into requirements, or repeat file options. [U7]
- New Python ≥3.10 environments omit the distutils startup patch. Tar processing defaults to `tar-codec`; stricter validation can reject previously accepted archives and generated sdist bytes can differ. The hard-link/full-length tar-name regressions were repaired in 0.13.1. `uv build --clear` refuses output directories containing its sources. Windows ARM64 now prefers native Python, irrelevant to the two shipped Linux targets. [U7, U8]
- Cache formats change and can cause downloads/rebuilds; old and new uv may still share a cache. In the 0.12 series, package-operation errors were reclassified between exits 1 and 2, index-provided distribution hashes became enforced, malformed requirements options became errors, and workspace/group lock information became more complete. [U7, U9]
- Later patches tighten lockfile validation, credential URL matching, wheel name/size checks and preview-lock acceptance, including `--frozen`. Existing projects using previews must keep their required previews enabled. These are native CLI/project effects; Habitat does not parse uv diagnostics, uv JSON, project lockfiles or its exit-code categories. [U8; repository search of `internal/host`, `internal/core`, `internal/daemon`]

There is no Node engine requirement. The product's actual checked-in Node pin is **22.23.5**, not the older version in TESTING.md's general command section. uv is a native Rust executable; its source-build Rust minimum rises from 1.96 to 1.98, but Habitat does not compile uv. PyPI's `Requires-Python >=3.8` applies to its Python distribution, not execution of these standalone binaries. ELF inspection found maximum referenced GLIBC versions 2.17 (amd64) and 2.28 (arm64); neither exceeds the product's Ubuntu 24.04 baseline. This is an ABI inspection, not proof of every native workflow. [U3–U5; `runtime/core/artifact-lock.json`, `runtime/profiles/AGENTS.md`]

### Licences and dependency closure

Compared both downloaded release-source archives, including Cargo manifests/locks and licence files. The top-level MIT and Apache licence files are byte-identical; no common source licence/notice file changed. The full source comparison found 728 changed, 335 added and 182 removed files, so this is not a tiny patch interval. [U4, U5]

The registry Cargo graph changes from **682 to 653** entries, with **no git dependencies**. Compared all candidate entries to the existing artifact lock: 519 retain matching name/version/checksum; downloaded all 134 changed/new crate archives, verified each against the candidate Cargo.lock SHA-256, and read each packaged Cargo.toml licence. No missing licence declaration and no licence expression outside the existing expression set was found. This is declaration/source-identity review, not a full legal audit of every vendored file. [U4, U5, U10; `runtime/profiles/uv/artifact-lock.json`]

There **are** per-crate licence changes: `zstd` 0.14.0, `zstd-safe` 8.0.0 and `zstd-sys` 2.1.0+zstd.1.5.7 declare **BSD-3-Clause**, replacing their old MIT/Apache-family declarations. Regenerate those records rather than carrying the old values. Retain the vendored C notices and source archives. Existing MPL-2.0 and alternative LGPL/MPL declarations remain in the graph; uv's top-level licence is not the licence of the whole bundle. [U10; `scripts/uv-runtime-build.py`]

New crate names are `astral-html`, `astral-ini`, `astral-mail-headers`, `asyncband`, `bytemuck_derive`, `chacha20`, `compression-codecs`, `compression-core`, `font-types`, `harfrust`, `libyaml-rs`, `rand_pcg`, `read-fonts`, `skrifa`, and `yaml_serde`. They fit parser, concurrency, compression, cryptographic and font dependency changes rather than a new installation-time service. TLS/root-store updates include `rustls-webpki` 0.103.16 and `webpki-root-certs` 1.0.12. The notes describe credential-redaction/permission fixes and certificate distrust changes. Updating uv's managed-download catalog does not remediate an already installed Python or pip automatically. [U5, U8–U10]

### Both archive targets

The existing GNU target names and archive prefixes remain valid; both archives contain just the directory, `uv` and `uvx`. No Node native modules or npm per-platform packages are involved. Sizes below are downloaded release bytes, **not** final Habitat archives, which also retain all sources and notices. [U1, U4; direct archive inspection]

| Target | 0.12.13 compressed bytes | 0.13.12 compressed bytes | Candidate uv + uvx executable bytes |
|---|---:|---:|---:|
| linux-amd64 / x86_64-unknown-linux-gnu | 19,391,575 | 17,324,785 | 39,339,848 |
| linux-arm64 / aarch64-unknown-linux-gnu | 18,581,057 | 16,358,414 | 33,204,368 |

Candidate downloaded SHA-256 values match GitHub asset metadata:

```text
amd64  0bc2e0afabc7791518b20545e54bc5dec8c401b4063ce4b5060133a73210f8ee
arm64  33566e9a9736a658745e843cae59e9d749c46b370ec1a96394a1bbae4cfc64bc
source c3fcddb295f5f5aba36d233a4d8986b306763b808bfa213b593075d28749c918
```

Source archive size grows from 8,767,904 to 9,110,597 bytes. Final profile size must be measured after regeneration; fewer crates alone does not determine it. ARM64 `uv --version`, `uvx --version` (with their proper sibling filenames), and offline creation of a disposable environment using explicit system Python 3.12.3 passed. AMD64 execution was unavailable on the ARM64 research host; both ELF machine types were inspected. No managed Python download or real account was used.

## 2. Exact bump scope and checks

Change `runtime/profiles/uv/artifact-lock.json`: version, both target URLs and SHA-256s, release-source URL/SHA-256, and the complete 653-entry registry-crate list, with exact filenames, URLs, checksums and **packaged** licence declarations. Keep the existing prefixes. Derive the graph from the release's Cargo.lock, not a fresh Cargo resolution. The uv builder rejects omissions, duplicates and git sources and compares declarations against each crate archive. [U5; `scripts/uv-runtime-build.py`]

Rebuild `uv.tar.gz` and its `artifact.json` for each target. This regenerates the embedded artifact lock, component/file hashes, notices and retained source archives. Then regenerate the release manifest/digest for the actual selected profile set. The Python profile declares `requires=['uv']`; uv declares `requires=['native-build']`, so test that dependency closure rather than shipping an isolated profile by accident. [`scripts/build-profile-runtime.sh`, `scripts/uv-runtime-build.py`, `scripts/python-runtime-build.py`, `docs/operations.md`, build-and-verify section]

**Do not change** core/integration npm package locks, browser-lock.json, Python's artifact lock, Ubuntu requirements or browser locks for this bump. No carried uv source patch was found. No uv-specific accepted-version constant exists in `internal/host/release_closure_linux.go`; its Node/CoreAgentTools checks concern other components. Do not copy the core Rust-tools allowlist procedure onto uv: uv has its own source-retaining builder and licence-declaration checks.

Focused evidence for the implementation:

1. `python3 scripts/test-profile-runtime-build.py` — target selection, same-version lock shape and incomplete-source refusal; synthetic evidence only.
2. `./scripts/build-profile-runtime.sh --target linux-amd64 uv <fresh-absolute-output>` and the corresponding arm64 invocation — actual locked-byte downloads, complete crate declarations/sources, and sealed inventories. Other optional profiles can be assembled cross-target; native execution must still use matching hardware.
3. `gh attestation verify <downloaded-archive> --repo astral-sh/uv` for both binaries and source with a capable CLI — provenance verification, distinct from SHA-256 consistency.
4. Release-manifest creation/verification with matching core/integrations and selected optional dependencies, plus focused `internal/host` release-closure/platform/executable-architecture tests through `scripts/test-focused.sh` — prove actual shipped closure, not just a buildable lock.
5. On each native target, disposable-home `uv`/`uvx` version checks, offline explicit-interpreter venv creation, local wheel install/check and a frozen local project workflow. Check own-UID paths and no writes to another user's state if qualifying the profile for delivery. Do not treat archive assembly or this research's smoke test as mapped-user qualification.

## 3. Product features touched

- **Optional Python tooling distribution:** `scripts/download-profile-inputs.py`, `scripts/build-profile-runtime.sh`, `scripts/uv-runtime-build.py`; Python profile dependency in `scripts/python-runtime-build.py`.
- **Release verification and activation:** `internal/host/release_closure_linux.go`, `internal/host/runtime_payload_linux.go`, `internal/host/apply_generation_linux.go` consume generic profile inventories and payloads, not uv's CLI contract.
- **Native agent work:** Python dependency management is useful to agent shell commands, but `internal/daemon/agent_path_linux.go` explicitly appends core agent tools, not an automatic uv-profile PATH entry. Do not infer that this bump alone exposes uv in every session or ships it in core; personal commands keep precedence.
- **Storage view:** `internal/daemon/storage_breakdown_linux.go` recognises `.cache/uv`. Cache-format changes can alter size, but do not require a parser or category change.

No gateway identity, browser wire contract, credential broker or bundled browser capability changes are implied by this pin.

## 4. Separate capability proposals

These are optional conductor proposals, **not bump prerequisites**:

- **Python environment change preview:** 0.12.18 adds JSON output and `--check` for `uv pip install/sync`. A product view would need a versioned parser, explicit workspace/interpreter selection, cancellation, sensitive-output handling and normal execution approval. Do not infer that package metadata/build hooks are harmless merely because installation is a dry run. [U9]
- **Dependency/workspace inspection:** preview workspace metadata now supports `--output-version`; preview audit can consolidate advisory aliases. A UI integration would need an explicitly selected schema, preview negotiation, network-consent/error handling and synthetic malformed-output tests. [U8]
- **Stronger reproducibility workflows:** preview build-dependency hashes, proxy-index portability and lockfile-only frozen workflows could support opt-in agent recipes. Keep them project-scoped; preview requirements are enforced even with `--frozen`. No global preview flag or silent user lockfile migration. [U7–U9]
- **Accelerated Python workloads:** preview wheel variants detect CPU/GPU/TPU properties. Supporting that as a product capability needs actual accelerator/native-target qualification and a clear download policy; the native uv pin alone does not provide accelerator drivers or Python wheels. [U8]

## 5. Evidence and limits

Research downloaded both source archives, both candidate GNU binary archives, release/latest/PyPI metadata, attestation bundles and all changed/new crates. Source diff and licence checks described above passed. `python3 scripts/test-profile-runtime-build.py` passed **16 tests**; `python3 scripts/validate-project-view.py` passed. Final report validation includes `git diff --check`.

Not performed: full candidate profile builds, candidate release closure, amd64 execution, mapped-user profile acceptance, cryptographic attestation verification, exhaustive transitive-source legal/security audit or a full product gate. These are not claimed as passing. No pin or generated input was changed.

The safe-to-bump conclusion is specific to Habitat's current **native archive packaging boundary**. The upstream behavior changes above deserve disclosure, but no current Habitat contract consumes them or promises Python 3.14 for unpinned uv downloads. If the conductor wants such a policy, that is a separate product decision, not an implicit change in this bump.

## Sources

- **U1:** [Candidate release](https://github.com/astral-sh/uv/releases/tag/0.13.12) and [release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.12).
- **U2:** [Latest-release metadata](https://api.github.com/repos/astral-sh/uv/releases/latest), observed 2026-12-02; mutable discovery endpoint.
- **U3:** [PyPI version metadata](https://pypi.org/pypi/uv/0.13.12/json).
- **U4:** [Baseline release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.12.13), [baseline source](https://github.com/astral-sh/uv/releases/download/0.12.13/source.tar.gz).
- **U5:** [Candidate source](https://github.com/astral-sh/uv/releases/download/0.13.12/source.tar.gz), including Cargo.toml, Cargo.lock, licences and `.github/workflows/release.yml`; [upstream comparison](https://github.com/astral-sh/uv/compare/0.12.13...0.13.12). The comparison was performed locally on the release sources because the web comparison did not load.
- **U6:** [Attestations for the selected amd64 digest](https://api.github.com/repos/astral-sh/uv/attestations/sha256:0bc2e0afabc7791518b20545e54bc5dec8c401b4063ce4b5060133a73210f8ee).
- **U7:** [0.13.0 release and migration notes](https://github.com/astral-sh/uv/releases/tag/0.13.0).
- **U8:** [Candidate-tag changelog, 0.13 series](https://github.com/astral-sh/uv/blob/0.13.12/CHANGELOG.md).
- **U9:** [Candidate-tag 0.12 series changelog](https://github.com/astral-sh/uv/blob/0.13.12/changelogs/0.12.x.md).
- **U10:** Candidate Cargo.lock registry checksums and the corresponding crates.io archives, including [zstd](https://static.crates.io/crates/zstd/zstd-0.14.0.crate), [zstd-safe](https://static.crates.io/crates/zstd-safe/zstd-safe-8.0.0.crate), and [zstd-sys](https://static.crates.io/crates/zstd-sys/zstd-sys-2.1.0+zstd.1.5.7.crate). All 134 changed/new archive checks used this registry URL pattern and the candidate lock's exact versions/checksums.

Repository references above are paths at the assessed product commit, not claims about an installed deployment.
