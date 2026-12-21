Raised `@softeria/ms-365-mcp-server` from 0.207.0 to 0.207.1 for the Outlook calendar subject-filter fix. Regenerated the npm lock with Node 22.24.0 and npm 10.9.9 (`--package-lock-only --ignore-scripts`). Only the server pin, URL and integrity changed. The scope patch and package test now require 0.207.1. Scope edits, transitive dependencies and MIT licensing are unchanged. Both targets use the same npm archive; no native locks or notices changed.

Passed on Linux amd64:

- Fresh core and integrations archive builds and `runtime-release manifest` closure verification.
- `test-profile-runtime-build.py` (16 tests), `test-integrations-runtime.py` and the disposable payload's `microsoft-native.test.mjs`.
- `test-focused.sh` under `umask 077` for `internal/host` and `internal/daemon/integrations`, with the synthetic Microsoft runtime and pinned rclone enabled.

The arm64 build remains for the test server. Synthetic tests do not establish live Microsoft Graph behavior.
