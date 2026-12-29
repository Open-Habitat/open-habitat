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

## Follow-up: first send in an empty conversation

The first send could stay locked after a send-only outage, even after reloading or pressing Check. The host did not know the command and reported no history file, but the recovery verdict required present history. That prerequisite also existed in v0.4.0 (`9cec10146`); it was not introduced by the question-page repair.

The same receipt check now accepts `native_history: missing` as evidence only for an idle, empty conversation with no command or queued/held work. It returns the first message instead of replaying it automatically. The field keeps its attachments and draft model, and an unchanged explicit resend keeps its command ID on that conversation. An unreadable history, a conversation that already started, and an unconfirmed receipt are not evidence of non-delivery. Stop and the existing offline creation path are unchanged.

The shell command, late steer and Claude sign-in failures all reproduced with a single browser worker on both `79a018f3e` and `f8c74bff4`. They are not regressions from `6f947714f`. The shell test pressed a visible but disabled control; the sign-in fixture held a status read needed to make the resend possible; and the stale steer card also reproduced in a controlled hook test on both revisions when native history arrived before acceptance.

The edited-opening cases now wait for the real write. The original captured POST and its explicit retry remain the same command; the edit is a distinct command only after pressing Send. The assertion checks the exact text sent and verifies the native record, so seeing an optimistic edited bubble cannot make it pass.

The four new ordinary Chromium cases passed: five lost POSTs over 32 browser seconds with an attachment and non-default model, recovery within the retry budget, a lost reply after admission with another tab open, and reload during the outage. Against `f8c74bff4` the blackout still hid the model picker and reload still left Send disabled. All 32 ordinary first-message, offline outbox, reconnect and uncertain-delivery cases passed, including reconnect, reload and remove of the edited opening. The four app-shell offline first-send cases and all three existing first-send Stop cases passed as well.

Each new case, including the start-page goal, passed three times at 4× Chromium CPU throttling with up to 250 ms reply jitter. The edited-opening cases passed two repeats each after the reconnect fixture was made to deliver a normal invalidation after its new stream opened. The earlier reconnect run saw a seamless rejoin with no fresh receipt read, so it never reached the assertion about the edit. No test timeout changed. `scripts/test-web-fast.sh` passed (3,239 tests), as did UI reference and Project View validation.

After rebasing onto `a21da9923`, 31 focused ordinary Chromium cases passed, and the five new cases passed again at 4× and 250 ms jitter. The edited-opening reload had reached the right POST before its overall budget elapsed; after removing a wait for the unused workspace list to render, all 14 `first-message-close` cases and all three edited-opening stress cases passed, including a replay of the timeout's seed. Of the 16 rebased lab cases, 15 passed. The desktop guide closing on reload also failed on unchanged `a21da9923` with the same seed and was filed separately; the phone slow-start navigation failure from the earlier lab run did not recur. The final `scripts/test-web-fast.sh` passed all 3,240 tests, including the static and UI reference checks.

## Changelog

- Fixed question answers, clarifications and chat messages staying locked after an unsuccessful send retry. If another tab answers the last question, the unsent draft and its attachments stay available to copy or move.
- Fixed the first message staying locked after a send-only outage. If the server never received it, you can resend it in the same conversation with its attachments and model choice.
