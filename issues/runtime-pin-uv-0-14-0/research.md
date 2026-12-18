Verdict: safe-to-bump

Open Habitat packages `uv` and `uvx` as optional native tools. It neither invokes the removed options nor writes project locks. The upstream CLI changes matter to projects using the profile, but require no product adaptation. Only `runtime/profiles/uv/artifact-lock.json` needs a committed change.

## Installability and provenance

At 2026-12-18 00:32 UTC, [GitHub latest](https://api.github.com/repos/astral-sh/uv/releases/latest) was 0.14.0, published 2026-12-17 22:59:47 UTC (about 92 minutes old; little field experience). The [old](https://api.github.com/repos/astral-sh/uv/releases/tags/0.13.17) and [new](https://api.github.com/repos/astral-sh/uv/releases/tags/0.14.0) releases are immutable, stable and from the same automated publisher. No repository or publisher change apparent; this does not establish who has publishing access. [Old](https://pypi.org/pypi/uv/0.13.17/json) and [new PyPI metadata](https://pypi.org/pypi/uv/0.14.0/json) agree on repository, MIT OR Apache-2.0, Python >=3.8 and no required Python packages; neither is yanked. That Python floor is for PyPI, not for launching these standalone binaries. No npm package, registry signature, npm provenance, install hook, Node ABI or engine constraint applies to core Node 22.24.0 (`runtime/core/artifact-lock.json`). The builder runs neither upstream installer nor Cargo.

Downloaded release assets matched GitHub SHA-256 values and the subjects in the [GitHub attestation bundles](https://api.github.com/repos/astral-sh/uv/attestations/sha256:19b0137ea0cd936d640eb62ea5c1666515bba457eb234f5777e6f5c86b05ca5a), including provenance from `.github/workflows/release.yml`. This was a subject check, not cryptographic signature verification. Sizes below are compressed input bytes, not sealed profile sizes.

| Target / asset | 0.13.17 → 0.14.0 | Candidate SHA-256 |
|---|---:|---|
| linux-amd64 `uv-x86_64-unknown-linux-gnu.tar.gz` | 17,621,584 → 17,300,110 | `5ef099434875a9c9178db4c6d058b829f9b0619aaf9258ee38dec848acc216b9` |
| linux-arm64 `uv-aarch64-unknown-linux-gnu.tar.gz` | 16,788,505 → 16,372,297 | `8c02faed8eca1fba99194a9ee56c4795ff78d894bb28559cc2898257d7a88fef` |
| Both `source.tar.gz` | 9,177,707 → 9,211,925 | `19b0137ea0cd936d640eb62ea5c1666515bba457eb234f5777e6f5c86b05ca5a` |

Each binary tar contains regular executable `uv` and `uvx` under the existing prefix. ELF inspection found the expected machines and highest GLIBC symbol versions of 2.17 (amd64 pair) and 2.28 (arm64 pair), compatible with Ubuntu 24.04. Each target also downloads the same crate set.

## What changes for projects

The [release notes](https://github.com/astral-sh/uv/releases/tag/0.14.0) and [66-commit comparison](https://github.com/astral-sh/uv/compare/0.13.17...0.14.0) distinguish these from packaging changes:

- New wheels use content-addressed storage and can share hardlinks. Existing caches remain usable; cleaning or pruning requires a valid cache tag. Duplicate wheel paths and invalid entry-point names fail. Index and lock sizes now bound downloads, so inaccurate indexes can break installs.
- `uv pip` observes build-policy variables and per-package restrictions combine. Conditional workspace index pins now apply; older `uv_build` requirements resolve separately. Only direct requirements get `REQUESTED`. Revision downgrades require `--refresh`; `UV_LOCKED` and `UV_FROZEN` now require locks for scripts too. A frozen project is not an unlocked standalone script.
- Invalid specifiers and `exclude-newer` values fail; marker and group nesting caps at 32. Offset-free cutoffs and `UV_SYSTEM_PYTHON` are deprecated. Relative publish check paths follow `--directory`; the legacy tar backend is gone.
- Removed global `--isolated` (not `uv run --isolated`), `init --virtual`, `venv --[no-]system`, `--python-fetch` and `native-tls` controls. Use `tls-ca-store` instead of relying on `UV_NATIVE_TLS`. The default certificate store changes only on macOS and Windows.

## Lock, licences and proof for the bump

Update version and three release URLs/digests above; keep prefixes. The source archive's `Cargo.lock` matched the [tagged lock](https://github.com/astral-sh/uv/blob/0.14.0/Cargo.lock). Against the [previous lock](https://github.com/astral-sh/uv/blob/0.13.17/Cargo.lock) and product records, registry entries fall from 649 to 648, no git sources or new crate names. Drop `astral-tokio-tar` 0.7.1 and replace `astral-ini` 0.0.1 with [0.0.2](https://static.crates.io/crates/astral-ini/astral-ini-0.0.2.crate), including filename and URL. Downloaded SHA-256 `5a671d9d254e3df4064b15d8c3c7c81be7d1deb1eb0030b1d474d688a144e582` matches Cargo; its manifest declares no build script and the same MIT OR Apache-2.0 as both outgoing records. Other 647 identities and checksums unchanged. No new licence obligation identified.

`scripts/download-profile-inputs.py` and `scripts/uv-runtime-build.py` consume this lock, verify the exact registry set, digests and manifest licences, retain source archives and regenerate notices, inventory and `artifact.json` with `uv.tar.gz`. No separate core Rust-tool record, npm/package-lock, browser lock, carried patch or uv version constant in `internal/host/release_closure_linux.go` to change.

For the bump, verify all three assets with `gh attestation verify FILE --repo astral-sh/uv`. Run `python3 scripts/test-profile-runtime-build.py` (target and incomplete-lock refusals) and `python3 scripts/test-python-runtime-build.py` (dependency). Build `./scripts/build-profile-runtime.sh --target TARGET uv NEW_ABSOLUTE_OUTPUT` for each target; inspect notices and run `runtime-release manifest` with matching platform, core, integrations, native-build and uv descriptors as in `docs/operations.md` § Build and verify runtime archives. Smoke-test both versions via `uv --version` and `uvx --version` and a synthetic `uv run --frozen` project on each native architecture. These are follow-up checks, not builds or installed workflow tests performed here (`TESTING.md`).

## Product reach and separate proposal

`scripts/python-runtime-build.py` requires uv, which requires native-build. This affects optional Python environments and the frozen Playwright project workflow in `docs/operations.md` § Headless QA browser assets, not the core page reader. `internal/daemon/storage_breakdown_linux.go` already recognizes the uv cache and deduplicates hardlinked files by device/inode. No cache migration or shared cross-user store is needed.

The [new cache and cleanup rules](https://github.com/astral-sh/uv/releases/tag/0.14.0) make a useful separate storage improvement possible: explain that measured cache bytes need not equal space freed when environments retain hardlinks. Add a synthetic cache/environment hardlink case to `internal/daemon/storage_breakdown_linux_test.go` and reflect the distinction in the storage view. Keep cleanup with the native tool; do not bypass its tag check.
