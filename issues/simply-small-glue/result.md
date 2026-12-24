# Focused cancellation waits for Vite cleanup

The focused browser runner now starts Playwright directly. It forwards cancellation once as SIGINT to the Playwright process that owns Vite. Playwright can tear down its detached dev server instead of losing npm and its process group to TERM. The browser lock is held through that teardown, and the checkout lock through the focused runner's own cleanup. No listener or process is found or signalled by name or port.

## Proof and limits

- The new runner test pauses teardown of a detached loopback listener. Both locks stay held while the listener is still up, and the next run binds the same port. The old script did not deliver the runner's interrupt; the new regression passed ten repetitions, and all 23 focused runner tests passed after integration with the queue fix.
- With a real Chromium case running, TERM sent to the focused invocation's `timeout` interrupted Playwright. Vite's listener was already closed at exit and an unrelated detached listener was still alive. The first same-port retry reached the queue deadline behind the ten-repetition browser batch without starting. A targeted Chromium run afterward passed on the same ports without manual cleanup.
- This change targets catchable signals, not hard kills that prevent Playwright from running teardown.

## Decisions for later review

Ask Playwright to clean up its own child instead of finding and killing whatever is listening on the port. The latter risks stopping another checkout's server, and signalling npm does not wait for Playwright's detached processes.
