# Result: the first message no longer moves the phone timeline

The chosen workspace's start page now starts at the top of the empty area whether full or folded behind its line. Previously the folded state carried `margin-top: auto` through `.ah-conversation-stream:has([data-testid="new-conversation-start"]…)`, which bottom-aligned the timeline; sending removed the start page and that rule in the same step as the waiting message appeared, moving the timeline from y≈453 to y≈96. The layout rules in `NewConversationStartPage.css` now keep the timeline at the top for both states, so the waiting message takes the folded line's place on the phone and at 1440 px, including a workspace without a start page. `lab-first-message-flicker.spec.ts` records the timeline position across the send and covers both widths, the folded page, and a workspace with no page; its existing shift budget stays at 0.05.

Extra 20-repeat throttled runs with up to 250 ms reply jitter exposed a second shift in the same first-turn measurement: a new conversation's first snapshot can trail the event stream on a loaded host, and a transient missed-events card appeared above the composer while the native read that closes the gap caught up, moving `.ah-composer-stack` up and back down. The missed-events settle now uses the history-card wait for a conversation created in this view, so that read closes the gap without flashing the card; the composer field itself never moved.

## Other fixes carried in this round

- **Lost create acknowledgement test:** `browser-conversation.spec.ts` now expects the recheck that finds nothing started to stay on `?conversation=new`, leave the words in the field with no waiting bubble, make no second create attempt before Send, and create the conversation when the person presses Send.
- **Keyboard focus in the workspace search dialog:** the More dialog's focus effect depended on the whole dialog object, including the search text. Every search change rescheduled focusing the search input on the next animation frame, which under load could steal focus after Tab moved to the matching row. It now depends only on the dialog kind and its add-step state (`Caused-By: 04c396e38f`), with a unit test that changes the search, focuses a row, and flushes the frame.

## Verification

- `./scripts/test-focused.sh --area browser --lab --spec lab-first-message-flicker.spec.ts --spec lab-new-conversation-start-page.spec.ts --spec lab-start-page-goal-given-up.spec.ts`: **23 passed** after the final change.
- The jump case `first message layout 390 creating` under `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250 OH_REPLY_SEED=phone-first-fix OH_TIMEOUT_SCALE=4 OH_BROWSER_WORKERS=2 --repeat-each 20`: **20 passed**; the largest logged shift was 0.0311, under the unchanged 0.05 budget.
- `@workspace-choice-focus` light 1440 px under the same throttling and jitter (`OH_REPLY_SEED=phone-first-focus`, `--repeat-each 20`): **20 passed**.
- `new-conversation-plus.spec.ts` once: **20 passed**; the updated lost-create-acknowledgement case in `browser-conversation.spec.ts`: **1 passed**.
- `./scripts/test-web-fast.sh`: **3165 tests passed** with biome, typecheck and the UI-reference/catalog checks; `python3 scripts/generate-ui-reference.py --check` passed.
- Folded-state screenshots at 1440×900 and 390×844 in light mode are in `~/.local/state/oh-conductor/start-page-shots/new-start-folded-1440-light.png` and `new-start-folded-390-light.png`.

Synthetic lab, unit and browser evidence only; the whole suites, Go tests, clean gate, release packaging and live installations were not run.

## Changelog

- The new conversation's start page now starts at the top when folded, so sending the first message no longer jumps the timeline on a phone or at 1440 px.
- A new conversation's first turn no longer flashes the missed-events notice while its history read catches up under load.
- Typing in the workspace search dialog no longer lets a scheduled focus update steal keyboard focus from a matching workspace row after Tab moves to it.
