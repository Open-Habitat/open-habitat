# Session 21.12.2026

- Taskfleet 0.30.0, 0.31.0 and 0.32.0 released; Open Habitat main pins 0.32.0 (`taskfleet-0300-pin`, `taskfleet-0310-pin`, `taskfleet-0320-pin`). The test installation runs each account's per-home transition after switching the runtime; all homes reported activated on isolated-5.
- Harness conversations: three rounds each found one Taskfleet gap (Pi startup, keyed Stop/End, consumer extensions and attested probes). The last round mapped every remaining gap at once (`harness-owner-actions/result.md`); the maintainer chose to continue with an owner-only first trial.
- Finnish UI says "tuotos" for agent outputs; dot directories under `~/src` are no longer listed as workspaces; the 0.1.22 changelog section was restored and the release cut now refuses an unfinalized changelog.
- Triage of 47 unlaned issues: 18 closed, 11 testing items laned, 9 new items scheduled, shared-output follow-ups and line comments sent to prototype rounds, rule-based worktree cleanup scheduled.

Lesson: when an integration path depends on another component, ask the first worker to walk the whole path and list every gap, instead of stopping at the first one; three releases were spent finding them one at a time.
