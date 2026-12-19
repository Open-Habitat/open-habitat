Raised the optional uv profile from 0.13.17 to 0.14.0 for linux-amd64 and linux-arm64. The 648 registry entries match the released Cargo.lock: astral-ini moved to 0.0.2 with the same licence and astral-tokio-tar dropped out. The upstream MIT and Apache licence files are unchanged.

Both binary archives and the source archive matched GitHub's SHA-256 digests and passed `gh attestation verify` for `astral-sh/uv`. The profile and Python builder suites passed (16 and 11 tests), as did `scripts/test-focused.sh --area go --go-package ./internal/host` under `umask 077`.

Built the linux-amd64 uv profile with `scripts/build-profile-runtime.sh`. Its descriptor records 1,190 licence and notice files. The packaged `uv` and `uvx` reported 0.14.0 and `uv run --frozen` ran an offline sample project. No arm64 build or execution, full release manifest or installed-user test was performed here.
