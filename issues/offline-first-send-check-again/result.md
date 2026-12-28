# Offline first message returns to its draft

The creation check now looks for the attempt's `creation_key` in the snapshot and the live conversation list read afterward. If the conversation was created between the two reads, the first message goes into that conversation once, just as when the snapshot finds it. A failed read or a create request still in flight cannot give the words back. A check that finds no match returns only the attempt it checked, not other attempts in the same workspace. Its text, attachments and model go back to the new-conversation field without redirecting. The same draft is available from the home draft picker or after a reload.

Editing merged drafts keeps the model and level that the field showed before typing. The first-use starter retires its one-use model choice once the durable attempt owns it, so it remains recoverable on failure but is not inherited by a later unrelated draft.

## Ownership

Opening attempts keep their existing per-attempt ownership. Once words are returned, only the person sends them: even a later snapshot that proves the conversation exists leaves the unsent draft alone and the late conversation in the list. This does not claim that a returned draft has a single sender across tabs: two deliberate Send presses can each create a fresh attempt. That older fault is filed separately as @reasonably-nosy-battle and left unchanged.

## Evidence

- `first-message-close.spec.ts`, `reconnect-recovery.spec.ts` and `new-conversation-placeholder.spec.ts`: 84 passes with `--repeat-each 3` (including the new offline-check case at 1440 px and the unchanged created/not-created recheck cases).
- Offline model/level and uncertain-creation cases: 9 passes with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=issue2load2 --repeat-each 3`, without changing timeouts or assertions.
- `browser-conversation.spec.ts` draft-model choice and the 7 `lab-worktree-agent.spec.ts`/`lab-send-flicker.spec.ts` draft/trace cases passed; focused held-message/start-note/choice unit cases (42) passed.
- `scripts/test-web-fast.sh` passed: 3146 Vitest cases plus static, typecheck and UI-reference checks. Synthetic host/browser and unit evidence only; no live installation, release or CHANGELOG was touched.

## Review verification

- Before the repair, a create committed between the snapshot and catalog reads was offered as a draft instead of opening the conversation. The starter reused its previous model, and a unit test showed an edit changing the visible model from the second returned choice to the first.
- Unit tests also cover an in-flight create and an unrelated attempt in the same workspace, failure to read the catalog, and the draft staying unsent when its matching conversation appears later (before or after editing).
- All 60 focused ordinary browser cases passed, including the existing path that finds the conversation and sends into it. The selected creation and Stop cases passed all 33 runs under 4× CPU throttling and up to 250 ms reply jitter (three repeats each). The fast web run passed 3,164 tests plus lint, type, UI-reference and catalog checks; daemon tests and contract validation passed.

## Changelog

- Checking an offline first message finds a conversation created just in time, or gives the message back as an unsent draft. Editing returned text keeps the model shown, and a model chosen for the first-use conversation is not reused by the next draft.
