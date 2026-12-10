# Result

Pure pin raise: `@azure/msal-node` 7.2.3 → 7.2.4 and its exact
`@azure/msal-common` dependency 16.17.0 → 16.18.0. Updated the integrations
manifest, regenerated npm lock with locked Node 22.23.5 and
`--package-lock-only --ignore-scripts`, and raised the archive test assertion.
Only the root and two top-level MSAL lock records changed; the separate Azure
Identity dependency and shared server/adapter MSAL resolution remain intact.

Downloaded old/new npm artifacts, verified their SHA-512 lock integrity, and
compared the shipped LICENSE files: both remain byte-identical MIT. No native
artifact, Rust tool, Node pin, carried patch or verifier constant changed, so
those unrelated locks and notices were not regenerated. The native builders
regenerated shipped licences, component/file inventories and archive digests.

## Checks

Tested the changes against base `39c12d45ece38451449890e76c74cd75f217d23c`:

- Script-free `npm ci` and `node --test microsoft-native.test.mjs` passed under
  locked Node 22.23.5 in disposable scratch.
- `python3 scripts/test-profile-runtime-build.py`: 16 tests passed.
- Separate `scripts/test-focused.sh --area go --go-package` invocations for
  `./internal/daemon/integrations`, `./internal/msmcp` and `./internal/host`
  passed under `umask 077`.
- Fresh native `linux-amd64` core and integrations archive builds passed with
  `scripts/build-core-runtime.sh` and `scripts/build-profile-runtime.sh`.
- `scripts/test-integrations-runtime.py` passed against the built integrations
  archive and core runtime: sealed bytes, npm closure, licences, source patch,
  wrappers and interpreter.
- Integrations focused Go tests passed again with `OH_TEST_MICROSOFT_RUNTIME`
  and `OH_TEST_RCLONE` using the built runtime and copied synthetic fixtures,
  enabling the native single-grant test.
- Host focused Go tests passed again with `OH_CORE_ARTIFACT_DIR` pointing to
  the fresh core archive, enabling built-core closure verification.
- Built `cmd/runtime-release` and generated the development manifest for both
  archives, passing complete closure verification. Manifest uses the base
  commit above and synthetic version `0.0.0-runtime-test`; it is not a release.
- `python3 scripts/validate-project-view.py` and `git diff --check` passed.

## Limits

Build output stayed in a fresh directory under `/var/tmp/agent-scratch` and is
not committed or deployed. Linux arm64 archive acceptance remains for the
native test server after the parent publishes the change. No live Microsoft
sign-in, production installation, full clean gate or release cut was performed.
No product decision was needed. The issue tool rejects `fixed` for a chore;
a parent question timed out, so the declared default was taken: close as
`done`, retaining the chore type, and merge.
