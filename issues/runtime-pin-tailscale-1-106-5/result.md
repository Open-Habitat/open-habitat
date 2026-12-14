# Tailscale 1.106.5

Raised `tailscale` and `tailscaled` from 1.104.7 to 1.106.5 in the integrations lock, host acceptance checks, fixtures and archive tests. Both Linux archives matched upstream SHA-256 files. The four executable digests came from the extracted bytes.

Regenerated both Go notices with Go 1.27.4 using both targets. All 78 CLI and 87 retained daemon licence sections were unchanged apart from version labels. The daemon no longer includes gonotify or its licence. No npm, Node, Rust, patch or networking policy changes were needed.

Passed on Linux amd64:

- Focused host and daemon Go tests, contracts checks and all six `own-machines.spec.ts` browser tests.
- `test-profile-runtime-build.py` (16 tests) and `test-tailscale-uids.sh` (distinct UIDs and locked shields-up preferences).
- Fresh core and integrations archive builds, `test-integrations-runtime.py` against the built core, and `runtime-release manifest` and `verify` for the combined development archives.

The arm64 archive build and native execution remain for the test server. The networkless UID check does not exercise systemd or a live tailnet. No deployment or release was performed.
