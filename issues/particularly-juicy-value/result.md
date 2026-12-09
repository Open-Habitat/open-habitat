# Result

The reported invocation used `BROWSER_HOST_REAL_BROWSER=1` as a boolean. The synthetic host actually splits that setting into the Xvnc and Chrome executable names. It tried to start `1` as Xvnc, so the rail could not start a browser and there was no viewer to connect. The spec now reports the required format before attempting sign-in and checks the start response before waiting for the viewer. `TESTING.md` gives the working invocation. The last-tab assertion checks the notice kind rather than Finnish copy.

## Verification

- Focused web checks: lint and type check passed; 2,471 tests passed.
- Focused native frame spec, one worker and real TigerVNC/Chrome: 10 repeats of each Ctrl and Cmd case passed; three more of each passed with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250`. This is evidence from disposable browser profiles, not an installed-host or physical Mac test.
- On the harvest branch, focused web checks passed (2,475 tests), and the native frame spec passed three more repeats of each case with one worker.
- Logs: `/var/tmp/agent-keep/particularly-juicy-value/`.

## Decisions for later review

Keep the fixture's explicit executable pair rather than auto-discovering binaries for `1`: choosing which native executables to run is part of the opt-in lab setup. No product behavior changed. The test-only diff and documentation were self-reviewed; no independent review was needed.
