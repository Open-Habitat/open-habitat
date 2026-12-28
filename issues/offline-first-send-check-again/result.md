# Offline first message returns to its draft

When the explicit creation check succeeds and no snapshot conversation carries the attempt's `creation_key`, `App` now calls `returnUnstartedCreations` for that workspace. The unbound creation record is marked returned with its original model/level choice, the opening tab copy is cleared so no "Waiting for the agent" bubble remains, and the creation view is removed rather than redirecting to the workspace. The person stays in the new-conversation field with the text, attachments and chosen model/level; editing and sending is one explicit action, and the create request is not made again until the person sends. Returning by another workspace route, the home draft picker, or a reload projects the same returned record.

The new-conversation page now persists its model/level under the `new` draft-model key and hands that choice into the held first-message entry, so a failed create retains it in the durable attempt record. `recoveredCreationChoice` supplies the returned draft's choice to the creation composer, and edits consolidate the text while preserving the choice.

## Ownership

The waiting opening attempt keeps its existing owner: the document that created it holds the attempt's Web Lock (with the existing IndexedDB claim fallback when Web Locks are unavailable) and owns its record until it is bound to a conversation or explicitly returned. `returnUnstartedCreations` only returns records owned by the current document (or ones an orphan recovery already marked returned under the lock after the old document was gone). Another live tab cannot take the waiting record, and the check itself has no send path; the first message is never posted twice. A returned draft becomes an ordinary unsent draft under the composer; its next send is a fresh user action and `rememberPendingCreation` retires the returned record under the new attempt's lock.

## Evidence

- `first-message-close.spec.ts`, `reconnect-recovery.spec.ts` and `new-conversation-placeholder.spec.ts`: 84 passes with `--repeat-each 3` (including the new offline-check case at 1440 px and the unchanged created/not-created recheck cases).
- Offline model/level and uncertain-creation cases: 9 passes with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=issue2load2 --repeat-each 3`, without changing timeouts or assertions.
- `browser-conversation.spec.ts` draft-model choice and the 7 `lab-worktree-agent.spec.ts`/`lab-send-flicker.spec.ts` draft/trace cases passed; focused held-message/start-note/choice unit cases (42) passed.
- `scripts/test-web-fast.sh` passed: 3146 Vitest cases plus static, typecheck and UI-reference checks. Synthetic host/browser and unit evidence only; no live installation, release or CHANGELOG was touched.

## Changelog

- An offline first message whose creation check finds nothing returns to the new-conversation field with its text, attachments, workspace, model and level instead of waiting for an agent that never received it.
