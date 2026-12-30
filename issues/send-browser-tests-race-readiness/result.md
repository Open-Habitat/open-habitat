# Result

The Shell and queued-answer specs press Enter only when their send control is enabled. The Claude window spec lets the status reads that enable the resend finish and holds only reads for the matching conversation after the edited resend starts. Existing action and delivery assertions remain. The Shell case passed 3/3 with Chromium slowed 4× and reply jitter; Claude passed 3/3 with two workers and jitter and 3/3 at 2× and jitter, including native history. The separate Claude draft recovery defect is tracked by `@claude-sign-in-restores-edited-words`.

## Other pre-freeze reds

The five lab failures at `3112b9835` were each exercised three times against v0.4.0 (`15a8e6cf2`): 15/15 passed. On the repair branch with two workers, the original unsupported-model recap and queued-answer cases each failed 3/3; both passed 3/3 with the fixture repairs. The original, unchanged gap and idle cases each passed 3/3.

| Baseline case | What the rerun and evidence showed |
| --- | --- |
| Lab unsupported-model recap | Test race. The fixture's automatic recap can compete with the intended manual request; a live refusal can also precede native settlement. Disable automatic recaps in this case and wait for settlement before requesting the recap. |
| Lab forced journal gap | Left unchanged (3/3). The stream assertion depends on when the snapshot covers the synthetic gap or the intended recovery backoff expires; the controlled journal unit tests exercise both recovery orders. |
| Lab idle Pi slots | Left unchanged (3/3). The baseline dialog named the fifth turn as still working; visible final text was not proof that its native turn had settled. |
| Lab queued answer | Test race. The draft remained in the field after Enter; the test had not waited for steering readiness. The repaired case still checks the native queue, the rail, and withdrawal. |
| Ordinary two uncertain-send tests | Old test premise. Since `0647cb897`, an idle empty conversation with positively missing native history can prove that its first send did not arrive. Make history unavailable in these two cases so they still exercise an actually unknown outcome. Both repaired tests passed 3/3. |
| Ordinary composer focus | Left unchanged (3/3). The baseline reached transcript focus but did not observe the native keyboard scroll after the jump; this case depends on the transcript layout and browser scrolling. |
| Ordinary offline outbox edit/cancel | Left unchanged (3/3). The baseline stopped waiting for the asynchronous connection banner before exercising any queue action. |
| Ordinary next waiting row | Seven cases left unchanged (21/21): open send layout; reading place/queue/composer; one line and wake; unregistered-row close at desktop and phone; return to working conversation. Baseline misses were around reload/first history paint, the short wake observation window, or settlement of a held turn. The two unregistered-row traces already contained the final answer in the end context. No repeat reproduced a layout or delivery defect. |

The original ordinary sorting run was 27/33; only the two obsolete uncertain-send fixtures failed, three times each. These are focused Chromium results, not a clean whole-suite receipt. The initial gate was under memory pressure; the focused evidence, not the memory counter alone, determined what changed.
