Verdict: safe-to-bump

Raise only the optional uv profile lock. Both target archives sealed with the
existing builder against a temporary 0.13.17 lock. The new Python download
default affects unpinned user commands, not Habitat's separately locked Python
3.14 or its browser wheelhouse. No product command relies on the old default.

## Installability and provenance

[GitHub release metadata](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.17)
showed an immutable stable release published 2026-12-16 21:39 UTC, less than a
day old and still [latest](https://api.github.com/repos/astral-sh/uv/releases/latest)
at inspection. The automated publisher changed since [0.12.13](https://api.github.com/repos/astral-sh/uv/releases/tags/0.12.13),
not the repository. GitHub marks commit `d5cdcc6` verified. All three downloads
matched GitHub's SHA-256 values and the subjects in the repository's SLSA v1
[attestation records](https://github.com/astral-sh/uv/attestations) for
`.github/workflows/release.yml`. This checks metadata, not signatures: the
available CLI lacked `gh attestation verify`. Repeat that check on each file
with `--repo astral-sh/uv` as described in the [release](https://github.com/astral-sh/uv/releases/tag/0.13.17).

[PyPI](https://pypi.org/pypi/uv/0.13.17/json) reports not yanked, Python >=3.8
and no distribution dependencies. Habitat uses neither wheels for uv nor npm:
no npm signatures, provenance, lifecycle scripts, Node ABI or engine constraint
on core Node 22.23.5 (`runtime/core/artifact-lock.json`). The [manifest](https://github.com/astral-sh/uv/blob/0.13.17/Cargo.toml)
raises source Rust from 1.96 to 1.98; we neither compile crates nor run upstream
installers. Both GNU tarballs still contain regular `uv` and `uvx` ELF files
under their existing prefixes. Highest GLIBC symbol version observed in `uv`:
2.17 on x86-64, 2.28 on AArch64, within Ubuntu 24.04's ABI.

| Download | 0.12.13 bytes | 0.13.17 bytes | Verified candidate SHA-256 |
|---|---:|---:|---|
| linux-amd64 `uv-x86_64-unknown-linux-gnu.tar.gz` | 19,391,575 | 17,621,584 | `aed32e5d7f83da8d91dc5cd266791282eb2c4d0393ae825d26786d1cf72ac55c` |
| linux-arm64 `uv-aarch64-unknown-linux-gnu.tar.gz` | 18,581,057 | 16,788,505 | `2eefc2d3869caf3d37b709ac7c06b5edf41fedae286a0c0d98f62ee20f8980b4` |
| shared `source.tar.gz` | 8,767,904 | 9,177,707 | `b63ace01254ac5eab980f765991f6994b06b3a0842ec89d09b7bc465360584ae` |

The [tag diff](https://github.com/astral-sh/uv/compare/0.12.13...0.13.17)
retains MIT OR Apache-2.0. Apache text is identical; [MIT](https://github.com/astral-sh/uv/blob/0.13.17/LICENSE-MIT)
updates the years and adds OpenAI copyright. The release source's [Cargo.lock](https://github.com/astral-sh/uv/blob/0.13.17/Cargo.lock)
matched the tag byte-for-byte. Against the profile lock, 177 name/version pairs
leave and 144 enter (682 → 649 registry records, no Git dependency). New names
include Astral parsers, compression codecs and font processing via `usvg`;
this is the source inventory, not proof all are linked. Downloaded all 649
[registry archives](https://crates.io/) (91,205,946 bytes), checked Cargo
checksums and read each packaged `Cargo.toml`. No missing or new licence
expression relative to the old inventory. Preserve MPL sources, alternative
licences and vendored notices, not just uv's own licence.

## User-visible changes and affected code

The [0.12 maintenance notes](https://github.com/astral-sh/uv/blob/0.13.17/changelogs/0.12.x.md)
include a Windows-only wheel fix. The [0.13 changelog](https://github.com/astral-sh/uv/blob/0.13.17/CHANGELOG.md#0130)
changes unpinned downloads to Python 3.15 but still accepts installed compatible
3.14. Included constraints now enforce hash directives and reject editables;
repeat file options instead of packing paths into one value. New 3.10+ venvs
omit the distutils patch. Stricter tar handling can reject archives or change
sdist hashes. `build --clear` refuses outputs containing sources. Windows ARM
interpreter preference does not affect Linux. Cache changes may trigger new
builds/downloads and temporary quota pressure. 0.13.17 also enforces local
archive hashes and prevents installation writes through links into cached files.

`scripts/uv-runtime-build.py` publishes `runtime/bin/{uv,uvx}` and requires
`native-build`; `scripts/python-runtime-build.py` requires uv. This reaches
workspace package installs, tool runs and optional browser QA. For the frozen
workflow in `docs/operations.md` (Headless QA browser assets), use the supplied
3.14 explicitly, not a new unpinned download: `runtime/profiles/browser/artifact-lock.json`
contains CPython 3.14-specific wheels. `internal/daemon/storage_breakdown_linux.go`
counts `.cache/uv` without parsing its format. Neither core page reading nor
the host release verifier invokes uv to resolve packages.

## Mechanical update and proof

In `runtime/profiles/uv/artifact-lock.json` change version, both target URLs
and hashes and the source URL/hash above. Recreate `crates` from every registry
entry in the released lock, with exact filename, URL, checksum and verbatim
manifest licence. `scripts/download-profile-inputs.py` fetches these inputs;
`scripts/uv-runtime-build.py` checks the complete set and regenerates source,
licence, notice, component and file records through `scripts/profile-runtime-build.py`.
No carried patch, separate notice file, npm/package lock, core Rust tool record,
browser lock or uv version constant in `internal/host` needs editing.

Scratch runs of that Python builder yielded `uv.tar.gz` of 118,022,178 bytes
(amd64) and 117,265,672 (arm64); final serialization can affect size. On amd64
both version probes returned 0.13.17 and offline venv creation and `uv run
--no-project python -V` passed with explicit system Python 3.12.3. Not an arm64
execution, packaged 3.14, container build or installed-user test.

For the bump follow `TESTING.md`: run `python3 scripts/test-profile-runtime-build.py`,
`python3 scripts/test-python-runtime-build.py`, `python3 scripts/test-browser-runtime-build.py`
and `go test ./internal/host -run 'TestReleaseClosure|TestReleaseExecutableArchitecture'`.
Run `scripts/build-profile-runtime.sh --target TARGET uv NEW_ABSOLUTE_OUTPUT`
for each target. Include the new descriptor and archive alongside matching core,
integrations and prerequisites in `runtime-release manifest` and verify against
the new digest (`docs/operations.md`, Build and verify runtime archives). Smoke
both tools and a frozen offline 3.14 QA project on each native target.

## Separate proposals

[0.13.17](https://github.com/astral-sh/uv/releases/tag/0.13.17) supports
`--tls-ca-store`: add an opt-in private-index recipe tested with a synthetic
CA rather than changing global trust. PEP 832 `.venv` redirects now work
without preview flags. If Habitat adds environment discovery, test redirected
environments and validate destination access before presenting workspace
links. Neither feature requires integration to use from the shell.
