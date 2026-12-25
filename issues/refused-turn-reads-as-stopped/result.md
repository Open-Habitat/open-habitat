# Result

## Cause

The managed Pi runs the site-rule extension before a turn it starts. When the
check succeeded and refused the route, the refusal was a custom message; when
the check itself failed (an `execFile` error, timeout or unreadable reply), the
extension used one hard-coded English sentence and aborted the run with
`ctx.abort()`.

The abort made Pi save an empty assistant reply with `stopReason: "aborted"`
after the `oh-ai-rule` custom message. The daemon projected that reply as an
ordinary aborted turn, so the history showed *Keskeytit* / *You stopped it*.
The branch scan also did not count the refusal as the turn's answer, so the
conversation had no `last_reply`, no new-reply attention and therefore no place
in *Sinun vuorosi*.

The check itself is `/opt/open-habitat/current/open-habitat pi-turn-rule`, run
with a 20 s timeout. The Go command has an 18 s context and, when a route is
paused, spawns the pinned Node model helper with its own 12 s limit to find an
alternative. Simultaneous starts on a loaded guest can make that child fail or
outlive the timeout; any such failure was refused immediately with the English
sentence. The one-in-150 trial occurrence was not reproduced locally, but the
failure path is the only route to that sentence.

## What changed

- `ai-rule-extension.mjs`: the unreadable-check sentence is English or Finnish
  according to the person's language, and a failed check is tried once more
  before the turn is refused.
- `ai_rules_linux.go` / `recap_linux.go`: the extension is generated with the
  person's Finnish preference, matching the rest of the site-rule messages.
- `history_blocks_linux.go`, `history_linux.go`, `history_window_linux.go`:
  the extension's `oh-ai-rule` refusal is marked, and Pi's empty aborted reply
  after it (also across another extension's message and forward, tail and
  content page boundaries) is left out. The dropped key is marked published
  so a later settlement does not send the abort alone; a stopped reply with
  visible text or thinking is kept and content reads stop at their target.
- `process_interrupted_linux.go` / `schedule_runs_linux.go`: the refusal
  message is the turn's answer in the branch scan, marked `replyRefused`, and
  the synthetic aborted reply after it does not clear it. The snapshot names
  it as `last_reply` so the conversation rises to the person's turn, while a
  scheduled run refused this way stays failed/interrupted rather than done.
- `history.schema.json` / `rest_linux.go`: the rest report keeps `waited` as
  the cut-off wait fact and adds `wakes_itself` for whether `wake_linux.go`
  will actually wake it (not after a person stop, an old rest or branch, or a
  recent automatic wake); a person-stopped process wait is not a wake.
- `ai-rule-extension.mjs` logs the error's code, signal and killed flag on a
  failed attempt, and logs unreadable output, so the next occurrence leaves
  evidence without exposing the command line or paths.
- Added `[Unreleased]` changelog entry.

## Proof

- `internal/daemon/pi-device-test/ai-rule.test.mjs` passed (3 tests): a single
  failed check is retried and succeeds, a persistent failure says the sentence
  in Finnish, and the real pinned Pi saves `oh-ai-rule` followed by an empty
  aborted reply. The new retry/Finnish test was run against the previous
  extension and failed (`not ok 2`).
- `TestAIRuleRefusalIsNotAPersonStop` and
  `TestAIRuleAbortFilterAcrossPagesAndStops` in
  `internal/daemon/ai_rule_history_linux_test.go` passed: a refusal followed
  by another extension's message and then the abort is projected without the
  abort in whole, tail and forward reads; a person-stopped reply remains and a
  later stopped reply is not swallowed; `scanBranch` names the refusal as the
  reply with no cut turn or error; and `runOutcome` reports a refused scheduled
  run as failed/interrupted. The added forward/tail/content cases cover page
  boundaries and two settlements on one handle.
- `TestAIRuleExtensionCarriesThePersonsLanguage` checks the Finnish and
  English generated extension; `TestRestReportSeparatesACutWaitFromAnAutomaticWake`
  checks the wake eligibility fact; `TestThinkingOnlyRepliesStayOutOfTheFallbackGate`
  keeps a thinking-only failed reply empty for the fallback gate and keeps a
  thinking-only stopped reply.
- Focused Go daemon tests (`GOFLAGS=-run=...` through
  `scripts/test-focused.sh --area go --go-package ./internal/daemon`) and
  `scripts/test-focused.sh --area contracts` passed.
- `scripts/test-focused.sh --area web` passed (biome, typecheck, 334 files,
  2943 tests); `scripts/test-focused.sh --area contracts` passed.

- Independent review: four Claude Fable 5.2 calls (finder, two verifiers and
  a spot-check; assessment receipt
  `2026-12-25-llm-review-rule-refusal-and-trial-findings`). Each pass found
  real defects in the previous revision; all were fixed and covered by tests,
  and the final changes were spot-checked clean.

## Limits

- The exact one-in-150 trial timeout was not reproduced; the retry is tested
  with a synthetic first-attempt failure. A timeout failure can now take up
  to 40 s before refusing, and the diagnostic log only records code, signal
  and killed flag.
- The unreadable-check fallback follows the existing site-rule message
  convention (Finnish or English); the other shipped interface translations
  were not added to these server-side rule messages here.
- The abort's stop row is removed in the daemon's history projection; a live
  stream frame between the abort and the history refresh is not separately
  filtered.

## Decisions for later review

- **Retry once before refusing.** Choice: try the check a second time after a
  spawn error, timeout or malformed reply; keep the 20 s limit per attempt.
  Alternative: only raise the timeout, or have `pi-turn-rule` skip the
  alternative lookup when paused. Why: a transient failure on a loaded machine
  is the observed class, the second attempt needs no model and makes a
  refused turn rarer without weakening the rule check.
- **No new stored marker.** Choice: recognise the existing `oh-ai-rule` custom
  message and Pi's empty aborted reply in the projection and branch scan.
  Alternative: add another native entry from the extension after aborting.
  Why: the pair already records the refusal and the abort; another stored entry
  would only duplicate it.
- **Refusal is the turn's reply.** Choice: treat the visible refusal as the
  branch's `last_reply` so the rail raises it to *Sinun vuorosi*, while
  `replyRefused` keeps a scheduled run from reading it as a finished answer.
  Alternative: leave it as an ordinary quiet conversation or add a separate
  failure state. Why: the person must see that their turn did not run and why,
  and the existing reply-attention flow does that without a new rail state.
- **Automatic-wake report matches the wake rule.** Choice: the rest report
  keeps `waited` and adds `wakes_itself` under the same conditions as
  `wake_linux.go`. Alternative: clear `waited` or soften the card text always.
  Why: `waited` also names a cut wait and keeps its run fresh for the report;
  `wakes_itself` carries only the promise the card makes.
