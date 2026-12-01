# A never-started conversation can be closed, and its message is kept

## Reproduction

In the synthetic held-message harness (`internal/daemon/never_started_linux_test.go`):
a new conversation whose Pi exits before it is ready, then another agent's
`message create --delivery follow-up`. On the old code `conversation show`
listed no held message at all (the agent's message was hidden from `held`),
close refused it as `control_uncertain`, and a start that failed because the
workspace had gone said `start_problem: unproven`. Both new tests failed on
the old code and pass now.

## What changed

- **Close route.** A conversation without native history (never started,
  start failed, stopped) is closed with `conversation delete --empty-only`
  and from the browser's header close, which is now offered for
  `start_failed` too. While it holds an undelivered message the close says
  so instead: the daemon refuses with `undelivered_messages`, and the
  browser disables its close with that reason beside the existing
  start-failure notice (retry, take back). Taking the message back
  (`queue delete --held`, the browser's take-back) or delivering it lets
  the close through. Archive and `archive show` say `no_native_history`
  for such a conversation, pointing at close.
- **Retry after a stop.** A failed start someone then stopped keeps its
  messages; the browser shows the same start-failure notice for it (when
  there is no history), and `conversation resume` / the retry now takes the
  held-message start path for a stopped handle that holds messages, so it
  delivers them even without a history to continue.
- **No silent loss (delivery model).** A held message stays held across a
  failed start and is delivered, once, when a later start succeeds (any
  later send, `conversation resume`, the browser's retry). This was already
  the daemon's model; what was missing was visibility. Status now lists
  another agent's or a scheduled run's held messages as `held_others`
  (`pi-held.schema.json#/$defs/heldOther`), and the sender's repeat of
  `message create` with the same key answers `outcome: held` with the
  receiver's `start_problem` (`agent-message-sent.schema.json`). The agent
  skill documents this.
- **Start failures are recorded.** The daemon logs `conversation_start`
  with `outcome attempt` and `outcome failed` plus a classified reason (and,
  for a Pi that did not become ready, `detail` exited/no_answer/refused,
  exit status and stderr class, never stderr text). Causes that were
  `unproven` now name themselves where they are known:
  `workspace_unavailable` (workspace deleted, in the Trash, renamed or
  being deleted), `workspace_moved` (the ID names another directory now),
  `no_native_history` (a continuation without a history). The status and
  eligibility `continuation` field still says `unproven` for these, so its
  enum is unchanged. Census uncertainty stays `unproven`.
- **Actionable refusals.** `conversation delete --empty-only` refuses with
  `undelivered_messages`, `not_empty` or `conversation_busy`;
  `archive show` and `conversation update --archived` with
  `no_native_history`; `conversation resume` passes the new start codes
  through. The CLI words each with the next step.

## Removing the stuck conversation on the reporting installation

Once this version is installed, the daemon restart that comes with the
upgrade drops the daemon's in-memory handle of the never-started
conversation, together with its held message: that conversation had no
native history, so it disappears from the rail by itself. If it is still
listed (a handle created after the upgrade), the owner opens it and presses
take back in the start-failure notice, then closes it from the header; or
an agent runs `queue delete --held --conversation pi:… --idempotency-key …`
and then `conversation delete --conversation pi:… --empty-only`. The sending
agent's message was never delivered and should be sent again if it is
still wanted.

## Tests run

All under umask 077.

- Go: `TestNeverStartedConversationKeepsAnAgentMessageAndCloses`,
  `TestHeldAgentMessageIsDeliveredByALaterStart` (start_failed and stopped),
  `TestHeldStartNamesAMissingWorkspace` (new), refusal codes added to
  `TestCloseEmptyAfterIdleStop`. `./scripts/test-focused.sh --area go
  --go-package ./internal/cli` passed. The same for `./internal/daemon`
  (with `-race`) passed except for the pre-existing schedule-goroutine race
  (`TestScheduleAgentCommandsGateAndLimits`, and through the same goroutine
  `TestAgentSiteUntrustedFileIsUnavailable`), which also fails intermittently
  on main and is filed as `schedule-gate-test-race`.
- `./scripts/test-focused.sh --area contracts` passed after
  `go generate ./internal/contracts`.
- `./scripts/test-focused.sh --area web` passed.
- Browser: `queued-send.spec.ts` whole file (15 passed) with
  `OH_BROWSER_WORKERS=2`; the new case "a never-started conversation
  holding another agent's message says so, then closes" and the failed-start
  retry case `--repeat-each 3`; `browser-conversation.spec.ts` close and
  archive cases `--repeat-each 2`.

## Review

Independent `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2)
and `/assess-findings`: two confirmed findings, both fixed before landing
(the header close stayed disabled for an empty failed start; a stopped
never-started conversation with a held message had no take-back or working
retry). A third (a log write under the controller lock) was judged not to
matter; the write was moved out of the lock anyway.

The daemon race run also showed a pre-existing, intermittent test-only data
race in `TestScheduleAgentCommandsGateAndLimits` (it fails on main too); it
is filed as `schedule-gate-test-race` and not chased here.

## Decisions for later review

- **Refuse, not discard, on close.** Closing a conversation that holds an
  undelivered message is refused until the message is delivered or taken
  back. Alternative: close discards it and returns the texts in the reply.
  Refusal keeps one rule (nothing is lost without an explicit act) and the
  existing take-back already returns the person's texts and marks an
  agent's message cancelled for its sender.
- **Stays queued rather than reported failed.** The held queue already kept
  messages across a failed start; the fix makes that visible to the sender
  (`start_problem` on the repeat) and the person (`held_others`, the
  start-failure notice) instead of failing the send. Held messages still
  live only as long as the daemon, as before; the schema and skill say so.
- **Agent's message shown as a count in the browser.** The start-failure
  notice counts another agent's held message but does not draw its text
  (it is not the person's own waiting message); `conversation show` carries
  the text. Drawing it in the page can come with the agent-message UI.
- **`conversation_busy`** covers a Pi that is starting, stopping or working;
  other uncontrolled handles keep `control_uncertain`.
