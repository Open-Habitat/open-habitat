Verdict: safe-to-bump

Raise only the optional uv profile lock. Both target archives sealed with the
existing builder and candidate inputs. The 0.13 changes affect project commands,
not a resolver or output contract Open Habitat consumes. Keep the independent
Python 3.14 pin. This is not clearance to activate or advertise the profile.

## Installability and compatibility

The [0.12.14–24 notes](https://github.com/astral-sh/uv/blob/0.13.16/changelogs/0.12.x.md),
[0.13 changelog](https://github.com/astral-sh/uv/blob/0.13.16/CHANGELOG.md#0130)
and [tag comparison](https://github.com/astral-sh/uv/compare/0.12.13...0.13.16)
put the breaking changes at 0.13.0:

- Unpinned Python downloads move from 3.14 to 3.15; compatible installed
  interpreters still work. Request 3.14 explicitly in QA. Cache changes can
  trigger downloads or rebuilds, not a mandatory purge. New environments on
  Python 3.10+ omit the distutils startup patch.
- Included constraints enforce `--require-hashes` and reject editable entries.
  Repeat constraint, override, exclude and build-constraint flags for multiple
  files; one value is now one path. `uv build --clear` refuses output trees
  containing the source. The new tar backend can reject hard links or unusual
  extensions and change sdist hashes. Windows ARM preference is irrelevant here.
- 0.13.4 removed a distrusted certificate root; managed interpreter updates
  do not patch existing environments. [0.13.16](https://github.com/astral-sh/uv/releases/tag/0.13.16)
  can generate missing wheel RECORDs and writes `python-version` in `pyvenv.cfg`.
  Neither changes Habitat's archive verification.

### Measured inputs

Compared [old](https://api.github.com/repos/astral-sh/uv/releases/tags/0.12.13)
and [new](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.16)
release metadata. Downloaded all three new inputs and matched SHA-256. Sizes
are bytes; the last column includes retained sources and notices from a trial
seal, so exact output size depends on lock serialization.

| Input | Download old → new | Candidate SHA-256 | Trial profile |
|---|---:|---|---:|
| linux-amd64 `uv-x86_64-unknown-linux-gnu.tar.gz` | 19,391,575 → 17,744,272 | `26978cb79bfc8ce241cbe9d991003bd83a261c4e585d54c8a02901ee4783f806` | 118,125,608 |
| linux-arm64 `uv-aarch64-unknown-linux-gnu.tar.gz` | 18,581,057 → 16,661,208 | `749fd234af76f25cbcce0d2d2e9be86e3c0d66fbfe41d8154f29f29b9face1fe` | 117,119,124 |
| Shared `source.tar.gz` | 8,767,904 → 9,158,090 | `7444a5f40ccd9bdc3a00614362a197c4122e629a4e1a2f18bef0b62cf0d90f64` | included above |

Both GNU prefixes still contain regular `uv` and `uvx` ELF executables.
`readelf -d -V` found glibc-family libraries and libgcc_s, maximum GLIBC
symbols 2.17 (amd64) and 2.28 (arm64), within Ubuntu 24.04. No native npm
module, Node engine, Python or compiler is required to start them. Node 22.23.5
(`runtime/core/artifact-lock.json`) is independent. The [old](https://github.com/astral-sh/uv/blob/0.12.13/Cargo.toml)
and [new workspace manifests](https://github.com/astral-sh/uv/blob/0.13.16/Cargo.toml)
raise build-time Rust from 1.96 to 1.98 only.

### Supply chain and licences

- Latest stable on GitHub and [PyPI](https://pypi.org/pypi/uv/json) at review,
  published 2026-12-16 03:51 UTC, less than a day old. Both releases immutable;
  automated publisher changed, not repository. The [release workflow](https://github.com/astral-sh/uv/blob/0.13.16/.github/workflows/release.yml)
  now uses a commit-pinned token service. GitHub marks commit `8787597` verified.
  Queried [GitHub attestations](https://api.github.com/repos/astral-sh/uv/attestations/sha256:26978cb79bfc8ce241cbe9d991003bd83a261c4e585d54c8a02901ee4783f806)
  by each digest: matching release and SLSA subjects for all three; provenance
  names that workflow and commit. Inspected statements, not cryptographic
  verification; run `gh attestation verify FILE --repo astral-sh/uv` on each.
- [Old](https://pypi.org/pypi/uv/0.12.13/json) and [new registry records](https://pypi.org/pypi/uv/0.13.16/json)
  are not yanked, list Python ≥3.8 and no runtime dependencies. Neither PyPI
  nor npm supplies the profile. npm signatures, provenance and lifecycle hooks
  do not apply. No upstream installer or Cargo build script runs.
- MIT OR Apache-2.0 remains; the [MIT notice](https://github.com/astral-sh/uv/blob/0.13.16/LICENSE-MIT)
  extends Astral's years and adds OpenAI. Compared [old](https://github.com/astral-sh/uv/blob/0.12.13/Cargo.lock)
  and [new locks](https://github.com/astral-sh/uv/blob/0.13.16/Cargo.lock):
  682 → 649 registry records, 144 incoming checksums, no git sources. Checked
  all 649 crate digests and manifest licences (91,205,946 compressed bytes).
  The 16 new names include parsers, compression, randomness, request signing
  support and font processing via `usvg`; all offer MIT or Apache-2.0. This is
  the retained graph, not necessarily linked code. No new licence expression.
- Three existing names change to BSD-3-Clause: [zstd](https://crates.io/crates/zstd/0.14.0)
  from MIT, [zstd-safe](https://crates.io/crates/zstd-safe/8.0.0) and
  [zstd-sys](https://crates.io/crates/zstd-sys/2.1.0+zstd.1.5.7) from MIT/Apache.
  Keep their notices including bundled C `LICENSE` and `COPYING`; the builder
  already collects these alongside complete sources.

## Product paths and bump checks

`scripts/uv-runtime-build.py` ships `runtime/bin/{uv,uvx}` and requires
`native-build`. `scripts/python-runtime-build.py` requires uv, and the browser
profile in `scripts/profile-runtime-build.py` requires Python. Browser QA uses
a frozen project lock (`docs/operations.md`, “Headless QA browser assets”).
`internal/daemon/agent_path_linux.go` does not itself append a uv profile;
check the actual command selected. `internal/daemon/storage_breakdown_linux.go`
counts `.cache/uv`; `web/src/app/storageBreakdown.ts` suggests `uv cache clean`.
Neither reads the cache format.

1. Regenerate `runtime/profiles/uv/artifact-lock.json`: version, three URLs
   and hashes above, unchanged prefixes, and every registry name/version,
   filename, URL, checksum and exact packaged manifest licence from the new
   source lock. No carried patch, npm package-lock, browser lock, core Rust
   tool record or uv version constant in `internal/host/release_closure_linux.go`.
2. At `adfe66f2a`, `python3 -B scripts/test-profile-runtime-build.py` passed
   (16 tests). With a disposable candidate lock, `scripts/uv-runtime-build.py`
   sealed both targets (2,587 entries each). Both amd64 commands reported
   0.13.16; offline venv creation and `uv run --no-project` worked with local
   Python 3.12.3 and downloads disabled. No arm64 execution or installed proof.
3. On the actual bump rerun those builder tests, `python3 scripts/test-python-runtime-build.py`
   and `go test ./internal/host -run 'TestRelease(Closure|ExecutableArchitecture|OptionalClosure)'`.
   Run `scripts/build-profile-runtime.sh --target TARGET uv NEW_ABSOLUTE_OUTPUT`
   for each target to exercise `scripts/download-profile-inputs.py` and regenerate
   sources, notices, file/component inventory, archive and `artifact.json`.
   Include matching dependencies in `runtime-release manifest`, verify and stage
   per `docs/operations.md`, “Build and verify runtime archives”. As `TESTING.md`
   distinguishes, qualify both commands, offline Python 3.14 venv and frozen QA
   under mapped users on each architecture before offering the profile.

## Separate proposals, not bump work

- [Build hash enforcement](https://github.com/astral-sh/uv/pull/21411): offer
  an opt-in reproducibility check with transitive build hashes, preview-version
  detection and per-user execution. Report missing hashes separately from
  resolution failures.
- [Wheel variant targeting](https://github.com/astral-sh/uv/pull/23527): a QA
  tool could check a project's wheels for a specified deployment CPU. It would
  need explicit target properties and preview support, not assumptions based on
  the builder's CPU or a change to the shared browser lock.
