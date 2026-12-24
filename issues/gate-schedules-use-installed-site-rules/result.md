# Schedule fixtures supply their own site facts

`ConversationHandlerWithFixtureRuntime`, which the daemon test harness and the browser host share, now sets the existing `site` seam to an empty synthetic site. Schedules get the product default whatever is installed on the machine. The production reader, its trust checks and its fail-closed result are unchanged, and no test, assertion or timeout was edited.

## Proof

The clean host was reproduced with an empty tmpfs on `/opt` in a private mount namespace, running as the ordinary user. All runs went through `scripts/test-focused.sh`; Go ran with `-race`, the browser spec with one worker.

| Run on the empty `/opt` | Before | After |
| --- | --- | --- |
| The six named Go tests | 6 fail, `409 site_disabled` | 6 pass |
| The two `TestSiteRuleSchedule*` controls | 2 pass | 2 pass |
| `scheduled-runs.spec.ts` | 7 fail, HTTP 409 | 7 pass |

`TestScheduleAgentCommandsGateAndLimits`, `TestScheduleReservationsAndTheSwitch` and the admission recheck still set their own disabled or limited facts over the default.

## Limits

- This was a namespace on a development host, not a fresh release-gate VM. The full gate was not run; acceptance is the conductor's.
- The whole `internal/daemon` package is still red on an empty `/opt`: 21 tests of the newer AI rules read the installed rules in the same way. They fail identically without this change and pass where an installation exists. Filed separately; the next clean gate needs it.
- The browser runner takes `--spec scheduled-runs.spec.ts`; it refuses the `tests/` prefix.

## Decisions for later review

- **The default sits in the shared fixture constructor**, not in each test. The alternative was to set it in every schedule test and in the browser host, which would leave the next fixture test to fall through to the host again. The constructor is never used in production.
- **The synthetic site also declares no views**, because the same seam answers that question. This matches what a clean host gave before; on a host with an installation the fixtures no longer pick up its real view setting.
