## Result

The failure was in the test fixture, before the daemon or Pi started. The
handoff model change removed the exact script text the test replaced. The
daemon still checks the model in Pi's startup response before sending queued
prompts. The schedule and handoff tests now opt into the same fake-Pi model
substitution rather than rewriting the script. The schedule test sees the
child refuse startup and verifies the fake Pi did not receive a prompt.

The focused race-enabled daemon check passed `TestScheduleWillNotSendOnSubstitutedPiModel`,
`TestHandoffModelChoice` and `TestProcessCatchUpLogic`. No product code changed;
the substituted-model scenario drives the test RPC process, not a live provider.

## Decisions for later review

Share the existing ready-model fallback switch instead of updating the
string replacement. A change to the spelling or formatting of Pi's simulated
startup response should not disable the scenario again.
