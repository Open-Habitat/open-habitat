# Microsoft 365 MCP server 0.204.1

Raised the integrations pin from 0.191.0 and retargeted the scope patch and
packaging assertion. No scope replacements or tool selections changed. Node
22.23.5 and npm 10.9.9 regenerated the lock with `--ignore-scripts`; only the
root requirement and server record changed. Both registry tarballs matched
their locked SHA-512 digests and contained identical MIT licence text. No
native artifact locks, Rust records or Go notices needed changes.

Passed on linux-amd64:

- All 16 `test-profile-runtime-build.py` tests, fresh core and integrations
  archive builds, `test-integrations-runtime.py` and combined development
  manifest verification with `runtime-release manifest`.
- `microsoft-native.test.mjs` in the disposable payload, including cache
  reload, refresh, rotation and refusal cases.
- Focused Go race suites for `internal/host` and `internal/daemon/integrations`
  under `umask 077`, including the pinned server, native single-grant with
  rclone 1.76.0 and built Pi OAuth tests.

The native arm64 build remains for the test server. Synthetic checks do not
qualify live Microsoft consent, installed user isolation or a production release.
