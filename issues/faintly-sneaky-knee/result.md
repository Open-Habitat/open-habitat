# Result

The sharing and experiment rules landed with a daemon test default: a nil
reader in those tests uses a successful empty snapshot. That also covers the
credentials, model, login and compaction fixtures reported here. Tests that
exercise a policy supply their own reader. The production reader still fails
closed. `TESTING.md` explains how to supply site facts and check the
uninstalled case. Its optional `strace` hook rejects an access to the
snapshot even when the test itself succeeds.

The empty-`/opt` browser sweep caught another instance: signing in to
ChatGPT from Settings stalled because the synthetic device attempt still
read the installed rules. The browser host now gives ordinary and recreated
attempt devices the synthetic broker's reader, like the credentials device.

## Proof and limits

The full race-enabled `internal/daemon`, `internal/gateway`, `internal/cli`
and `internal/host` packages passed with an empty `/opt` in a private mount
namespace, including all 21 cases from the report. The first daemon attempt
hit its outer timeout and is not counted.

After the browser fixture fix, 28 selected specs passed in the same
conditions: 151 ordinary Chromium cases and 2 lab cases. They cover site
rules (including the new sharing and experiment specs), schedules, AI
settings and sign-in, mail accounts, public links and experiments.

These are focused synthetic checks, not a clean release gate or an
installed-host trial.

All 21 listed daemon cases also passed with the hook tracing them against a
synthetic file in the installed location: none accessed it. A smoke check
confirmed the hook rejects a successful open of that file. No real
installation was read for this check or modified.

## Decisions for later review

- Keep the daemon package's empty-snapshot default rather than also adding
  per-fixture overrides to the reported tests. The default covers the shared
  call paths without changing fixture behavior beyond the site facts; tests
  that check a policy still supply it explicitly.
- Give browser sign-in attempts the same synthetic rules as credentials,
  rather than bypassing policy with the fixture-home flag. This keeps policy
  behavior testable and keeps the reader when the fixture resets an attempt.
- Keep the trace hook opt-in and put it around the selected test executable,
  not the build or the normal gate. It needs `strace` and a disposable mount;
  ordinary full package checks still exercise the missing-installation case.
