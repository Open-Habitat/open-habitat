# Result

The daemon still validates the published origin record and its operator file. In an otherwise valid record, `scheduled_runs` is an inert presence marker: a valid legacy projection, an out-of-range value, and explicit `null` all mean “apply site configuration before starting runs.” Its contents never supply a limit. Invalid JSON, an invalid origin envelope, and an untrusted file still fail their existing checks.

When rules have never been published, the default is available only if the trusted origin record omits the marker or the operator-file reader establishes that the origin file itself is absent. A marker or any other origin read/parse error yields `site_rules_unavailable` with no capacity. Once rules are published, the snapshot alone decides: a positive value is the limit, zero is a deliberate pause, and an unreadable snapshot is unavailable rather than a reason to fall back.

## Proof and limits

- Reproduced the frozen race-gate failure locally: `TestSiteParse` rejected acceptance of an out-of-range value that the parser already treated as an inert marker.
- Before changing the gate, `TestSiteRuleScheduleGateBeforePublication` also failed for broken JSON, an invalid origin envelope, and an untrusted origin path: each incorrectly enabled the default limit. A legacy marker with a JSON value, including `null`, already suppressed fallback.
- After rebasing onto `main`, the focused daemon race run passed the parser, trust check, rule-publication and schedule-admission cases. To repeat the selection:

  ```sh
  (umask 077; GOFLAGS='-run=^(TestSiteParse|TestAgentSiteUntrustedFileIsUnavailable|TestSiteRuleSchedule.*|TestSiteSchedulePauseBetweenReservedRuns|TestScheduleAgentCommandsGateAndLimits)$' scripts/test-focused.sh --area go --go-package ./internal/daemon)
  ```

- The extra, unfiltered daemon race run hit its 15-minute outer timeout without a package verdict. The held-machine repeat and release gate are outside this run. The issue remains unlaned and in `testing` for that verification.

## Decisions for later review

- Keep the payload opaque rather than restoring legacy field validation. The record's origin and views are still usable when obsolete payload data is semantically invalid, and no policy can be derived from that data.
- Treat a rejected origin record as unknown, not as evidence of absence. Removing the default entirely would also change undeclared sites that have not yet published rules; keeping it only for established absence preserves their previous behavior without re-enabling a predecessor's disabled or restricted schedules.
