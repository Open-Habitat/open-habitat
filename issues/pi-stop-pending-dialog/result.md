# Result

The owner and joined participants can stop an accepted Pi turn while it waits on an extension dialog. Habitat sends the native abort before dismissing the turn's dialogs, including ones opened while it settles. A participant never answers a question or changes the owner's command receipt. After Stop, the same Pi can take another message. Where an extension asks before Pi publishes `agent_start`, the owner's status still exposes Stop.

## Decisions for later review

- Use Pi's turn abort rather than killing the process or cancelling the question first. Native cancellation unblocks the handler only after Pi has had the chance to mark the run aborted. It does not forcibly unwind extension code or undo side effects.
- End Stop's right to dismiss dialogs at native settlement, not at the later correlated receipt. An extension can start independent work between the two; new questions still belong to the owner. Reuse the bounded human wait for those questions rather than letting the old receipt time out during an answer. Dialogs in the stopped turn keep the ordinary abort budget.
- Keep pre-receipt slash-command and input-hook dialogs on the existing owner Answer/Cancel path. Stop is for an accepted turn; it does not open a second correlated request while a prompt receipt is outstanding.

## Verification

- Against unmodified daemon code at `49c388858`, the pinned-Pi regression stalled after both owner and participant Stop. At `00abe64b5`, both cases passed under `-race`: editor, queued confirmation, later select, no model request in the stopped turn, and another message over the same connection. The native follow-on case received a real owner answer while the previous Stop receipt was outstanding. A synthetic wire test checked abort-before-cancel and the later answer beyond the ordinary abort deadline.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon` ran the whole daemon package. Stop, editor, permission and guest-route cases passed. The two failures, `TestProxyTokenIsPiKeyWithSuffixAndMovesAKey` and `TestProxyTokenForGoogleKeys`, also reproduced on unmodified `main` at `69001aa89`; they are tracked as `@immoderately-grateful-silver`. The package run was not green. The conductor accepted the baseline exception based on the passing affected checks.
- `./scripts/test-focused.sh --area browser` passed all 16 cases in `extension-editor-question.spec.ts`, `permission-question.spec.ts` and `multiplayer.spec.ts` with two workers. These are synthetic browser fixtures; no live deployment was changed.
- `./scripts/test-focused.sh --area contracts` passed. No schemas or generated contracts changed.
- Independent finder and verifier review and assessment identified the follow-on dialog's ownership and receipt deadline failures; both were fixed. Review, assessment and test logs are under `/var/tmp/agent-keep/pi-stop-pending-dialog/`.
