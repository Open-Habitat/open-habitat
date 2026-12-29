# Result

The lock predates the new question page. In the synthetic browser host, the original POST and its same-ID repeat missed the host, the real receipt endpoint returned 404, and the controls stayed disabled. Own answers, preset choices and clarifications reproduced it both at v0.4.0 (`15a8e6cf2`) and before the repair. A 32-browser-second send-only 502/503 blackout at v0.4.0 also left the main composer editable but unable to send, whether the failed POST came from an own answer or an ordinary message. In the installation trial, taking the browser wholly offline or losing a reply after admission recovered; failing only send POSTs stranded the draft.

The shared send recovery now gets fresh receipt and history evidence after the automatic replay. If the replay did not arrive either, the conversation unlocks in both the question page and the main composer instead of waiting indefinitely. An unchanged manual retry keeps the original command ID, including after reload; an edited draft uses a new ID. The question page's check uses the same reconciliation as reconnect and the conversation's check. Unknown delivery still is not proof of failure.

The cross-tab case reproduced separately: a preset choice won, the late own answer got 409, and the first tab's panel vanished. An optimistic answer no longer counts as having sent the saved draft; if the host closes the question without accepting this tab's attempt, the draft-only page remains reachable and its attachments move with it. Returning to the conversation restores the list, not the page of a question that settled while the person was away. The person can open that draft explicitly from the list.

The conductor chose to keep existing daemon idempotency and not add a wire operation to fence delayed requests. The daemon refuses a second answer once the question closes. A clarification leaves the question open: if an exceptionally delayed original enters after a missing-receipt check and the person has already changed and sent the draft under a new ID, both clarifications can arrive.

## Evidence

- Before the repair, the three dropped question-send cases failed against current and v0.4.0 browser hosts after both attempts missed. Both 32-second blackout cases failed in v0.4.0 on the main Send button. The cross-tab regression failed before its fix even though the fixture observed the late 409.
- 32 focused browser cases passed: own answer, choice, clarification and ordinary message under dropped POSTs, delayed admission, lost HTTP reply after admission, and complete disconnection. Existing question writing, Stop and restart recovery cases also passed.
- Eight fault and reconciliation cases each passed three times with 2× CPU throttling and up to 250 ms reply jitter (24 passes). Both blackout cases and all four Finnish/English desktop/phone Explain checks also passed at 4×. An earlier broader 4× run was stopped after two existing writing/layout specs reached their unchanged 30-second budget; both passed in the normal focused run.
- `scripts/test-web-fast.sh` passed (3,238 tests); final type check, UI reference check and Project View validation passed.
- The return-to-panel regression failed on desktop and phone after `6f947714f`. Both sizes passed two isolated repeats just before it, and both passed three repeats after the fix with 2× CPU throttling and up to 250 ms reply jitter. The last-question notice test also passed with a reachable unsent draft and no open questions.

## Changelog

- Fixed question answers, clarifications and chat messages staying locked after an unsuccessful send retry. If another tab answers the last question, the unsent draft and its attachments stay available to copy or move.
