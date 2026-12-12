# Result

The owner can answer or cancel a Pi question while the slash handler is waiting for it. The answer uses the serialized stdin writer without taking the correlated-request slot. Only Pi's matching receipt accepts the prompt; a dialog event cannot. Overlapping correlated requests stay serialized and can give up before writing. A `handled` receipt returns to idle when no native run is active, and work held behind it is dispatched.

## Verification

- The pinned Pi 1.10.0 fixture ran a registered slash command and accepted its editor answer through Habitat's question endpoint after more than the ordinary 15-second deadline. It also checked select, confirm, editor cancellation, refusal of late and duplicate replies, and dispatch of a held follow-on command without an `agent_settled` event. The existing ordinary-turn editor cases still passed.
- Focused Go checks passed with `-race`, covering the native fixture, RPC transport, questions, catalog, shell commands, compaction, continuation, abort and reload. The synthetic transport also checked busy request admission, an unanswered receipt, an internal prompt's fixed deadline and a failed UI write with stdout still open.
- `extension-editor-question.spec.ts`, `permission-question.spec.ts` and `lab-slash-menu.spec.ts` passed three focused runs (33 cases total). Contracts drift check passed. The browser cases run against synthetic hosts; the native fixture provides separate pinned-Pi evidence.
- Independent finder and verifier review with assessment: fixed the cross-conversation lock wait, dispatch of held work after a handled receipt, and the original diff's overly broad interactive timeout. Review, assessment and test logs are in `/var/tmp/agent-keep/pi-slash-command-dialog-timeout/`.

## Decisions for later review

- Give interactive prompts an extra 30-minute ceiling only when Pi emits a supported dialog before its receipt; resume the ordinary receipt budget after answers, without exceeding that ceiling. This leaves time to answer without binding the request slot indefinitely to an extension that may not resume. A missing receipt is still uncertain. Internal recap, rewind and reload keep their own budgets.
- Leave `pi-stop-pending-dialog` open. Abort can still wait for an in-turn dialog while the controller refuses further answers. Cancelling it implicitly could resume extension code before Stop takes effect, so it needs a separate fix and ordering test.
