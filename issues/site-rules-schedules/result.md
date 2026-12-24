# Result

The applied `scheduled_runs` rule is now the only source of the live schedule allowance. The origin document no longer emits a limit; an older origin document remains readable for unrelated features. A pre-rules installation with a legacy declaration does not widen its allowance while waiting for an apply. With no declaration and no browser choice, the limit remains 20.

Dispatch checks the rule again for each reserved job, including after model validation. Already-running jobs settle normally. Existing schedules are listed and can still be cleaned up. A lower cap does not evict schedules; it restricts activation. The shared timer still delivers one-off wakes.

Focused race-enabled daemon tests, host and broker tests, generated contracts, and the scheduled-runs browser spec pass. The daemon test lowers the rule between two reserved jobs, proves that only the first started, settles it while the rule is off, delivers a one-off wake, restarts while off, and shows restoration at a lower cap without duplicate dispatch. Existing activation tests cover the cap and a concurrent rule change before save.

## Decisions for later review

- Keep the regular catch-up behavior for due runs never reserved while off. If the switch changes after a run is reserved, record that attempt as skipped because the site switched off, not as a failed job or a reason to pause its schedule. This avoids replaying work from an old reservation or editing someone's cadence to repair it.
- Keep the one-off wake path independent, even when both features share the timer.
