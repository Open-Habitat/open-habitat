# Result

Agent-made schedule changes now produce Habitat's line from an `oh-schedule-change` native conversation entry written through the existing Pi companion, not from bash output. Creation, update, pause, resume and deletion retain their controls even when the command prints nothing. Replayed creates add no second line. The agent guide explains the independent record and the separate `history_recorded` outcome.

The owner sees each line after the associated reply without splitting its tool steps; reading/search anchors follow that grouping. Participants receive neither the schedule fact nor an empty placeholder. Readback follows the recent active branch and stops at the fresh record UUID instead of projecting the whole conversation.

## Verification

Final code/fixture revision: `d62b00918d224398733a54bd730467e103370b6f`, after rebasing onto `347fb2150`. The implementation commit is `b31b524a3`; range comparison confirmed its patch was unchanged by rebase. Subsequent changes are issue/documentation only.

Passed under `umask 077`:

- `GOFLAGS='-run=Test(Schedule|Guest|History|Notice|Native|Member)' timeout 1500 ./scripts/test-focused.sh --area go --go-package ./internal/daemon` — race-enabled scoped daemon checks. Includes all five change actions without any printed tool result, replay deduplication, deletion history, unpersisted-but-acknowledged writes, active versus abandoned branches, and guest filtering.
- `timeout 120 node --test internal/daemon/pi-device-test/notices.test.mjs` with private scratch — both bridge cases passed, including wrong-session refusal and injected native write failure, without prompting a model.
- `OH_WEB_WORKERS=2 timeout 1500 ./scripts/test-focused.sh --area web` — static/type checks and 2,431 tests in 282 files passed. The added timeline regression also checks reading-position keys and indices.
- Focused Playwright `tests/scheduled-runs.spec.ts --repeat-each 3`, under the host-wide browser lock with one browser worker and 0–60 ms reply jitter — 12 passed. The change-line case now uses an actual daemon/bridge-written native entry with no injected bash result, reloads the page, and uses the existing controls. The obsolete stdout-envelope history fixture was removed; native persistence plus the timeline unit regression replace its coverage.
- `./scripts/test-focused.sh --area contracts` — generated contracts and schema checks passed.
- `issuectl doctor --json`, `python3 scripts/validate-project-view.py`, and `git diff --check`.

Early web/browser attempts exposed overloaded test timing and a synthetic fixture that invoked the schedule route before its initial reply had settled. The final runs above passed after reducing concurrency and making that fixture await settlement. Two broader, unfiltered daemon-package attempts did not complete (one reported `Terminated`); neither is counted as passing evidence. The final Go evidence is the explicit scoped selection above, not a whole-package pass.

The project-view validator also treated inline example Markdown in `issues/cross-workspace-file-links/result.md` as repository links. The same documentation repair had landed on main while this worker ran; rebase retained main's fix and dropped the duplicate worker commit. No file-link behavior changed.

After rebase, the scoped Go selection (including membership tests), web suite, contracts and repeated browser spec all passed again. The fixture now observes an actual reply before awaiting idle: an optimistic user row and an absent Stop button alone could precede the native turn. This required one extra fixture assertion, not a production change.

Evidence and review artifacts: `/var/tmp/agent-keep/massively-melodic-toys/`. No screenshots or captured HTML were committed. These are synthetic checks, not a deployed installation, provider-model, kernel quota or distinct-UID proof. The full browser suite and clean gate were deliberately not run; deployment and live try-out remain with the conductor.

## Review

Independent `/llm-review` plus `/assess-findings`: routine review with additional attention to concurrent native writes and the existing participant filter because daemon state/history and a contract changed. Finder `claude-fable-5-2`, verifier `gpt-6-astra`. Three confirmed findings were fixed here: empty guest rows, mismatched reading anchors, and unnecessary whole-history readback. The verifier checked the fixes; no follow-up issues remain. The large-history timeout risk was not measured, and the bounded scan is not a wall-clock guarantee.

## Decisions for later review

- **Native custom entry, not printed output or a new store.** Alternatives were parsing stdout or retaining a parallel change journal. Pi's existing writer keeps the change on the conversation's native branch without adding model-visible speech or another source of truth. No authority moves between components.
- **Preserve a committed mutation if its history write fails.** Alternatives were rollback or returning a retryable mutation error. Neither is safe after the schedule was committed. `history_recorded=false` reports that the line could not be verified; the guide says to tell the person and not repeat the mutation to repair history.
- **Read only the recent active branch.** Up to 64 records per read attempt, with one read-only retry and file identity/stability checks, replaces unconditional whole-history scans. An excessively advanced or moving tail remains unverified; writes are never retried.
- **No stdout fallback or historical migration.** Older printed envelopes no longer create Habitat lines. Keeping that fallback would preserve the unreliable source and invite duplicates; schedules themselves and their existing runs are unchanged.

- **Classify this as a bug.** The tracker only permits `fixed` for bugs, while the item had been classified as an improvement. Losing an intended line when output is piped is a reproducible defect, so the type was corrected rather than substituting `done` for the requested `fixed` status.

These were autonomous implementation decisions under the brief; no parent decision or security/authority exception was needed.
