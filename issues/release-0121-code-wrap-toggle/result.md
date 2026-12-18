# Investigation: not reproduced

The AMD64 release gate at `49a8b33e7` saw the medium-width code block stay pressed for the full five-second assertion after the second `toggle.click()` returned. The other three cases in the same spec passed. The ordinary gate had tracing off, so the failure log has neither pointer-up/click delivery nor the button's geometry during the press. The assertion failure is confirmed; its cause is not established.

`OutputBox` keeps the wrap choice in local state. The first press had already committed the wrapped render: the test verified both `aria-pressed=true` and actual wrapping. The handler from that render turns wrap off when activated. This rules out simply needing to wait longer for wrap to turn on, but `click()` returning does not establish that the button's `onPress` ran. A target that moved or disappeared during the gesture would still fit the log; there is no evidence to distinguish that from an intermittent test/automation interaction. The separately diagnosed first-message worker placeholder was delayed until the medium block's second pointer-down in four frozen-build probes. In all four, the placeholder disappeared before pointer-up and the conversation's viewport grew by 35 px, but the button stayed at the same screen coordinate and unwrapped successfully. That resize alone does not explain the failure.

## Verification

All browser checks used local synthetic hosts and AMD64 Chromium. The exact case was `tests/code-block-wrap.spec.ts -g 'reply code blocks wrap on request on a desktop'`; no retries or assertion changes.

| Build | Conditions | Result |
| --- | --- | --- |
| Frozen `49a8b33e7` | Six workers, trace off, no reply delay, gate seed `e8cb8abc75f7d4ad` | 36/36 passed |
| Worker baseline `f6c0dedf7` | Six workers, no reply delay, same seed, trace retained on failure | 48/48 passed |
| Worker baseline `f6c0dedf7` | Four workers, 0–250 ms reply jitter, same seed, Chromium CPU throttled 4×, stress timeout scale 4 | 30/30 passed |
| Frozen `49a8b33e7` | Six workers, 0–125 ms reply jitter, seed `code-wrap-alternate`, Chromium CPU throttled 2×, stress timeout scale 4 | 24/24 passed |

An earlier run of the last batch with the unscaled 30-second test timeout passed 23/24. The failing trace shows all wrap-off assertions passed before the test budget expired during the long block's Expand click. This was not the reported failure. No timeout change is proposed.

A diagnostic variant with an 80 ms pointer hold on the second click, 0–60 ms reply jitter and Chromium CPU throttled 2× passed 24/24 times. The four forced worker-placeholder probes used a 300 ms hold to deliver the response between pointer-down and pointer-up. The `OutputBox` and transcript reading-position unit checks passed all 23 tests.

The exact v0.1.21 tree (`5bcc30a2e`) passed the full clean gate on December 17, 2026, without a change for this symptom. The earlier wrap fix `755fec971` predates the failing build and addressed a different symptom: the control disappearing on the first press. Neither a new product change nor a test workaround is justified yet.

Leave open for evidence on recurrence. Capture the second press's pointer-down/up/click targets and the code rail and transcript positions in a trace. Do not retry the click or weaken the wrap/overflow assertions.
