# Implementation result

A settled reply that only waits for a scheduled wake now defaults to Hiljaiset. Verified live work still keeps the row in Käynnissä. The rail still honors an explicit section choice and the person's Nosta or Ei nyt. Once the final wake is no longer pending, the normal reply rule applies, including to the new reply from the wake. The host context, agent command skill and help now tell agents not to choose `quiet` just to wait for a wake.

## Decisions for later review

- **Keep the default in the rail.** The existing snapshot facts distinguish pending wakes from verified waits. Reusing them works even when Pi stops and avoids a new daemon state or wire field. The daemon still reports `held_by: wake` for an explicit Running choice, not for the default.
- **Preserve the existing rule for results with other wakes still pending.** An agent reporting back can choose `yours`; the guide says to do so. The alternative is to classify replies by which prompt triggered them, which the rail snapshot does not report today.

## Checks and review

- Focused Go checks passed for daemon and CLI. Focused web checks passed with two workers (2,485 tests); an earlier higher-concurrency run timed out in an unrelated document-preview test.
- Both changed Playwright specs passed all three repeats with two workers. The combined run passed 44 of 45 cases; the one failure matched the known next-waiting-row timeout in `staggeringly-amazing-cook`, and all three replays on main passed.
- Focused self-review of liveness, marks, and the post-wake fallback. No session, persisted daemon state, wire contract, or authorization change.
