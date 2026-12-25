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
  immediately after it is left out of both full and tail history reads.
- `process_interrupted_linux.go`: the refusal message is the turn's answer in
  the branch scan, and the synthetic aborted reply after it does not clear it,
  so the snapshot names it as `last_reply` and the conversation rises to the
  person's turn.
- Added `[Unreleased]` changelog entry.

## Proof

- `internal/daemon/pi-device-test/ai-rule.test.mjs` passed (3 tests): a single
  failed check is retried and succeeds, a persistent failure says the sentence
  in Finnish, and the real pinned Pi saves `oh-ai-rule` followed by an empty
  aborted reply. The new retry/Finnish test was run against the previous
  extension and failed (`not ok 2`).
- New `TestAIRuleRefusalIsNotAPersonStop` in
  `internal/daemon/ai_rule_history_linux_test.go` passed: both history readers
  drop only the aborted reply after the refusal (a person-stopped empty reply
  on its own remains), and `scanBranch` names the refusal as the reply with no
  cut turn or error. I saw it fail before the projection/scan changes (the
  refusal was not the reply).
- Focused Go daemon tests (`GOFLAGS=-run=...` through
  `scripts/test-focused.sh --area go --go-package ./internal/daemon`, 55.8 s)
  and `scripts/test-focused.sh --area contracts` passed.
- `scripts/test-focused.sh --area web` passed (biome, typecheck, 334 files,
  2942 tests).

## Limits

- The exact one-in-150 trial timeout was not reproduced; the retry is tested
  with a synthetic first-attempt failure.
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
  branch's `last_reply` so the rail raises it to *Sinun vuorosi*. Alternative:
  leave it as an ordinary quiet conversation or add a separate failure state.
  Why: the person must see that their turn did not run and why, and the
  existing reply-attention flow does that without a new rail state.
