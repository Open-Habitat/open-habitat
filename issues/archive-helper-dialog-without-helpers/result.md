# Result

## Why the helper read failed

The daemon's per-conversation Taskfleet reads (the helper list behind the
archive question, the worker-facts panel and the rest catch-up) ran
`taskfleet run list --output json` over the whole account and filtered the
conversation's runs out of it. `taskfleetRead` keeps at most 4 MiB of a
command's output. The whole-account list grows with every run ever started
(about 2 KB per run), so on a long-used account it passes 4 MiB and every
read fails: each conversation's helper status was "unavailable", whether it
had runs or not. An operator account on a pilot installation measured
4.23 MB for about 2,000 runs, which is past the bound. The maintainer's own
installation was not inspected; this is the cause found that matches every
conversation failing at once.

These reads now ask Taskfleet for one conversation's runs:
`run list --creator-session pi:<id>` (Taskfleet 0.20 and later; the core
runtime carries 0.21), plus `run show` for each run Habitat's takeover record
assigns to the conversation. A taken-over run Taskfleet reports as
`run_not_found` is no longer there to miss; any other failure to read one, or
an unreadable takeover record, makes the read partial (the rest catch-up
included, where Taskfleet's own unattributed warnings stay ignored as
before).

The other whole-account readers (snapshot worker counts, conversation list,
wake checks, workspace discovery and deletion checks) still use the unscoped
list and hit the same bound. They are filed separately as
`taskfleet-run-list-outgrows-read-bound` (intake, unlaned).

## The archive question

- A failed or partial helper read no longer turns a plain archive into the
  helper dialog. The question appears only when helpers may exist: the read
  named at least one, or the conversation's snapshot counts working or idle
  runs of its own.
- When it does appear after a failed read, the dialog says one thing about
  the failure: either that helper status could not be read just now, so none
  are listed, or (with rows) that some may be missing from the list. The
  rule sentence ("Archiving merges nothing. Restoring brings helpers back
  without starting them.") follows unchanged and covers the consequence.
- The archived conversation's helper note shows nothing when its read names
  no helper, instead of a lone "could not be read".

## Decisions for later review

- **A failed read with no helper evidence archives plainly.** Alternatives:
  keep asking (the earlier rule: "unavailable is not evidence of no helpers"),
  or block archiving until the read succeeds. Chosen because archiving
  touches no Taskfleet run: whatever exists keeps running or waiting, nothing
  merges and nothing is lost, and restoring brings it back. The question was
  only informative, and a question about something the person cannot see or
  act on is noise. The cost: if helpers exist but nothing could be read and
  the snapshot counts none, the archive notice does not name them.
- **"Helpers may exist" = the read named some, or the snapshot's
  `spinoffs_working`/`spinoffs_idle` is above zero.** Those counts include
  ordinary spinoffs, not only helpers, so the question can appear for a
  conversation whose only runs are spinoffs while the read fails. Erring
  toward asking in that narrow case was preferred over a new contract field.
- **The minimum Taskfleet version stays 0.15.** A 0.15–0.19 binary rejects
  `--creator-session`, which reads as unavailable (and, per the decision
  above, archives plainly). The shipped runtime is 0.21, so raising the gate
  would only touch test fixtures.

## Checks

- `./scripts/test-focused.sh --area go --go-package ./internal/daemon`, with
  the new `TestListParentRunsScopesToTheConversation` (scoping, takeover,
  `run_not_found`, unreadable takeover).
- `./scripts/test-focused.sh --area web` (lint, types, Vitest), with a new
  case in `HelperArchiveFlow.test.tsx` for failed reads with and without
  helper evidence.
- Browser: `helper-archive-read-failure.spec.ts` (new: helpers + partial read
  shows rows and the incomplete line; no helpers + failed or partial read
  archives with no dialog) and `helper-archive.spec.ts`, `--repeat-each 3`
  with two workers, all green.
- Review: one independent finder (GPT-6 Astra) over the daemon and web diff.
  One finding: the rest catch-up dropped the "taken-over run unreadable" flag.
  Confirmed against the code and fixed. No verifier call, because the fix was
  confirmed locally.
