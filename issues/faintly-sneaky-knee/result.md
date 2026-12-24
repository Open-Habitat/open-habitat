# Result

The sharing and experiment rules landed with a daemon test default: a nil
reader in those tests uses a successful empty snapshot. That also covers the
credentials, model, login and compaction fixtures reported here. Tests that
exercise a policy supply their own reader. The production reader still fails
closed. `TESTING.md` explains how to supply site facts and check the
uninstalled case. Its optional `strace` hook rejects an access to the
snapshot even when the test itself succeeds.

## Proof and limits

The full daemon, gateway, CLI and host package checks and the selected browser
specs are being checked under a private mount namespace with an empty `/opt`,
as an unprivileged user. The first daemon attempt hit the outer timeout;
its result is not counted. The hook accepted a command that didn't touch the
path and rejected a successful open of a synthetic snapshot. No installation
was modified.

## Decisions for later review

- Keep the daemon package's empty-snapshot default rather than also adding
  per-fixture overrides to the reported tests. The default covers the shared
  call paths without changing fixture behavior beyond the site facts; tests
  that check a policy still supply it explicitly.
- Keep the trace hook opt-in and put it around the selected test executable,
  not the build or the normal gate. It needs `strace` and a disposable mount;
  ordinary full package checks still exercise the missing-installation case.
