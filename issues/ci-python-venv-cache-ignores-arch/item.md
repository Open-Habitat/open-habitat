---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: observed by a worker while running focused Go checks
source_ref: taskfleet:01m8xkb0z2ktbkpm1bw21pbj90/ci-python-venv-arch
originating_run: 01m8xkb0z2ktbkpm1bw21pbj90
originating_run_kind: spinoff
lane: test-tooling
lane_seq: 2
preparation: ready
closed: 2026-12-03
---

# Pinned CI Python venv cache reuses wheels built for another CPU architecture

## Description

## Observed

On an x86_64 development host, `./scripts/test-focused.sh --area go --go-package ./internal/host`
fails `TestSiteSchemaDrift` with `ModuleNotFoundError: No module named 'rpds.rpds'`, on main
as well as on a feature branch. The pinned venv that `scripts/ci-python.sh` (`oh_ci_python`)
reuses from `<git-common-dir>/oh-ci-python/<key>/` contains
`rpds.cpython-312-aarch64-linux-gnu.so`: it was built on an aarch64 machine, and the checkout's
git directory was later used on an x86_64 one (a migrated host or a copied checkout).

## Cause

The cache key is `sha256(realpath(sys.executable), sys.version, requirements-ci.txt)`. The
interpreter path and version string are the same on both architectures, so the stale
compiled wheels are reused, and every schema-backed Go test (anything using
`internal/testpython.Validator`) fails like a product failure.

## Expected

The key includes the machine architecture (for example `platform.machine()` or
`sysconfig.get_platform()`), or the cached venv is verified by importing the pinned modules
before reuse and rebuilt if that fails.

Workaround: remove the stale `oh-ci-python/<key>` directory so it is rebuilt.
