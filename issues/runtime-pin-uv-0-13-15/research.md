Verdict: safe-to-bump

Open Habitat ships the native commands, not a wrapper around their resolver. The
0.13 changes matter to projects but require no adaptation in the product. Update
only the uv profile lock and rebuild both target archives. Do not change the
independent Python pin to match uv’s new download default.

## Installability and behaviour

Compared the [0.12.13](https://github.com/astral-sh/uv/releases/tag/0.12.13)
and [0.13.15](https://github.com/astral-sh/uv/releases/tag/0.13.15) release
sources and binaries. The [0.12.14–24 notes](https://github.com/astral-sh/uv/blob/0.13.15/changelogs/0.12.x.md#L969)
and [0.13 notes](https://github.com/astral-sh/uv/blob/0.13.15/CHANGELOG.md#L469)
put the compatibility boundary at 0.13.0:

- Unpinned managed downloads default to 3.15 instead of 3.14. A compatible
  installed interpreter still works; request 3.14 explicitly for reproducibility.
  Cache format changes may cost downloads or rebuilds, not a cache purge.
- Included constraints now enforce hash checking and reject editable entries.
  Repeat constraint, override, exclude and build-constraint options for multiple
  paths. New Python ≥3.10 environments omit the distutils startup patch.
- The default tar reader is stricter about hard links and extensions; built
  sdists can hash differently. `uv build --clear` refuses output containing its
  source. The Windows ARM interpreter preference does not affect Linux.
- 0.13.15 updates managed Python builds, scopes insecure-host exceptions during
  publishing and avoids unsafe partial wheel resumes with unreliable ETags.

### Measured release inputs

Downloaded both versions’ GNU tarballs and `source.tar.gz`; the old SHA-256s
match `runtime/profiles/uv/artifact-lock.json`, the new ones match the
[release API](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.15).
Bytes are upstream downloads and extracted executables, not sealed profile sizes.

| Input | Compressed bytes old → new | New uv + uvx bytes | New SHA-256 |
|---|---:|---:|---|
| linux-amd64 `uv-x86_64-unknown-linux-gnu.tar.gz` | 19,391,575 → 17,665,243 | 39,869,752 + 331,472 | `0bfe1e1319fcf977189b2cae1e39de6525f9412714a580b5c6d209d03e7dceab` |
| linux-arm64 `uv-aarch64-unknown-linux-gnu.tar.gz` | 18,581,057 → 16,705,348 | 33,649,704 + 297,784 | `9c7ffc5ef480251577f6388ef1c09b5d717a61df5b23bdbd03ebf63ee9102767` |
| Shared source | 8,767,904 → 9,146,558 | — | `0a23d19799d94bda6642731096db6561acc4cee9fc7342cd8934e3195875576c` |

Both prefixes and regular `uv`/`uvx` members remain. `readelf -d -V` shows
only glibc-family libraries and libgcc_s, maximum GLIBC symbol versions 2.17
(amd64) and 2.28 (arm64), within Ubuntu 24.04. No Node engine, native npm
module, Python interpreter or Rust compiler is needed to launch them. Core Node
22.23.5 (`runtime/core/artifact-lock.json`) is unrelated. The [workspace](https://github.com/astral-sh/uv/blob/0.13.15/Cargo.toml)
Rust minimum rose from 1.96 to 1.98 for source builds only.

### Trust and redistribution

- On 2026-12-12 this was the [latest stable release](https://api.github.com/repos/astral-sh/uv/releases/latest),
  published at 10:36 UTC that day: little field history. Same repository,
  immutable releases, different automated publisher. The [release workflow](https://github.com/astral-sh/uv/blob/0.13.15/.github/workflows/release.yml)
  changed token acquisition to a commit-pinned token service. GitHub marks the
  release commit verified. For each SHA above, the GitHub repository
  [attestations API](https://api.github.com/repos/astral-sh/uv/attestations/sha256:0bfe1e1319fcf977189b2cae1e39de6525f9412714a580b5c6d209d03e7dceab)
  returned matching release and SLSA subjects; provenance names that workflow
  and commit `4beab086383cda16c11141168a697f9ef11197db`. Inspected statements,
  not independent cryptographic verification. Verify each file with
  `gh attestation verify FILE --repo astral-sh/uv` before sealing.
- [Old](https://pypi.org/pypi/uv/0.12.13/json) and [new PyPI metadata](https://pypi.org/pypi/uv/0.13.15/json)
  agree: not yanked, Python ≥3.8 for that channel, no runtime requirements listed.
  Neither PyPI nor npm supplies the profile. npm signatures, attestations and
  lifecycle scripts do not apply; neither upstream installer nor crate build
  scripts run in the profile build.
- MIT OR Apache-2.0 remains. Apache text is identical; the [MIT notice](https://github.com/astral-sh/uv/blob/0.13.15/LICENSE-MIT)
  extends Astral’s years and adds OpenAI. Comparing [old](https://github.com/astral-sh/uv/blob/0.12.13/Cargo.lock)
  and [new Cargo.lock](https://github.com/astral-sh/uv/blob/0.13.15/Cargo.lock):
  682 → 655 registry entries, no new git sources. Checked all 136 incoming
  crate archives against Cargo checksums and read their normalized manifests.
  The 16 new names cover parsing, compression, font shaping, randomness and
  support libraries, all with MIT or Apache options. No unexplained installer.
  This is the retained graph, not a claim that every crate links on both targets.
- Three existing names change licence: [zstd](https://crates.io/crates/zstd/0.14.0)
  (MIT), [zstd-safe](https://crates.io/crates/zstd-safe/8.0.0) and
  [zstd-sys](https://crates.io/crates/zstd-sys/2.1.0+zstd.1.5.7) (MIT/Apache)
  now declare BSD-3-Clause. Retain their new notices including bundled C
  `LICENSE` and `COPYING`. The existing builder already collects them.

## Product paths and bump checks

`scripts/build-profile-runtime.sh` and `scripts/download-profile-inputs.py`
feed `scripts/uv-runtime-build.py`. Regenerate version, URLs, three digests and
all crate records (name, version, filename, URL, checksum, exact manifest
licence) in the uv lock. Keep target prefixes. The builder checks exact registry
coverage, rejects git sources and mismatches, and regenerates retained sources,
notices, component inventory, archive and descriptor. No carried patch, npm
package-lock, browser lock, core Rust tool record or uv version constant in
`internal/host/release_closure_linux.go` needs changing.

The profile requires `native-build`; `scripts/python-runtime-build.py` requires
uv. Agents reach `runtime/bin/uv` and `uvx` through `internal/daemon/agent_path_linux.go`.
Browser QA uses the Python chain and a frozen project lock (`docs/operations.md`,
“Headless QA browser assets”). Storage reporting counts `.cache/uv` in
`internal/daemon/storage_breakdown_linux.go`; `web/src/app/storageBreakdown.ts`
suggests `uv cache clean`. Neither parses cache entries or resolution output.

Checks for the bump, not run as part of this source assessment:

1. Run `python3 scripts/test-profile-runtime-build.py`,
   `python3 scripts/test-python-runtime-build.py` and `go test ./internal/host
   -run 'TestRelease(OptionalClosureRequiresLocks|ClosureInventory)'` for
   selection, sealing, dependency and closure guards.
2. For each target run `scripts/build-profile-runtime.sh --target TARGET uv NEW_ABSOLUTE_OUTPUT`.
   Inspect retained notices and sources. Include the descriptor and archive in
   matching complete `runtime-release manifest` inputs with required profiles,
   then verify and stage per `docs/operations.md`, “Build and verify runtime archives”.
3. As `TESTING.md` distinguishes, only a native installation proves workflows.
   On both architectures check resolved paths and versions of both commands,
   create an offline venv with the profile’s Python 3.14, and exercise a frozen
   QA project without a managed interpreter download.

## Separate feature proposals

- [0.12.18](https://github.com/astral-sh/uv/releases/tag/0.12.18) added JSON
  and `--check` for `uv pip install` and `sync`. An environment-change preview
  would need an explicit project/environment selection, a user-authorized
  native run, and UI distinguishing planned changes from resolution failures.
  A check is not a sandbox for build hooks.
- [0.13.7](https://github.com/astral-sh/uv/releases/tag/0.13.7) added schema
  selection for preview `uv workspace metadata`. A workspace inspector would
  need a tested schema reader, fallback for other installed uv versions and
  per-user execution. Neither feature belongs in the pin update.
