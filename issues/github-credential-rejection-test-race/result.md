# Result

Already fixed in `0aaad5b691`; verified and marked fixed here without another
code change. The test now locks `flightMu` around its live `verifyAfter` write.
The background verifier calls `settle` and reads the delay under that same mutex,
so the formerly unsynchronized access has a happens-before relation. The test
still uses the same adapter for the replacement credential and checks its first
rejection is `verifying`, not the previous credential's `expired` verdict.

## Evidence

Verified on `9f44c3674`:

- 30/30 race-enabled repetitions passed with one parallel CPU hog:
  `GOFLAGS='-run=^TestRejectionIsConfirmedAgainstTheSameCredential$'
  ./scripts/test-focused.sh --area go --go-package ./internal/nativegh`.
  Batch bounded at 180 seconds, hog at 170 seconds; umask 077.
- Full nativegh package passed with the race detector (5.589 s):
  `timeout 180 ./scripts/test-focused.sh --area go --go-package ./internal/nativegh`.
- Logs: `/var/tmp/agent-keep/gate-flakes-wave-2/github-repeat.log` and
  `nativegh.log`.

## Decisions for later review

Keep the existing synchronization fix rather than create a separate adapter,
which would discard the prior credential's confirmed rejection and weaken the
assertion. Review: source/history and mutex-scope self-review; no new product or
authorization change and no live-credential test.
