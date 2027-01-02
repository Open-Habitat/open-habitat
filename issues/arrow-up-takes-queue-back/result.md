# Result

Arrow up in an empty message field now takes Pi's waiting queue back through
the same action as the queue card's button (`onRestoreQueue` / `clearNativeQueue`).
Attachments, answered questions, returned copies and an uncertain outcome
therefore behave exactly as they do from the button. Steering and follow-up
messages both come back in Pi's order.

The key handler shares one guarded restore action with the button: a press
while a restore is already under way, or while restore availability is not
enabled, is consumed without a second request and without falling through to
history recall. A press when the agent has just taken the queued message also
stops there even if the daemon returns nothing, so its copy is not put in the
field in the same press. With no queue rows, arrow up recalls earlier prompts
as before; text in the field, an open list, IME composition and modifier keys
leave the recall path alone.

A message held because Pi is starting is not served by the queue card button;
that waiting bubble belongs to Stop's take-back path, so this change leaves it
there.

The queue card's restore tooltip and the message field's Explain card (V01)
name the ↑ key in Finnish, US English, Japanese, Simplified Chinese and
Traditional Chinese. The generated UI reference and locale source records
were updated.

## Verification

- `./scripts/test-focused.sh --area web` (same as `scripts/test-web-fast.sh`):
  Biome, TypeScript, 370 test files / 3,334 tests passed, including catalog
  parity, Finnish/Japanese/Chinese catalog checks, UI-reference check and
  browser readiness. Only the pre-existing informational `useTemplate` finding
  in `IntegrationsSettings.tsx` remained.
- Focused browser specs:
  - `queued-send.spec.ts --tag "arrow up"`: 2 passed (33.8s) — steering and
    follow-up taken back, edited and sent once; the agent taking the message
    just before the press leaves the field empty and one native copy; empty
    queue recall still works.
  - `lab-queued-answer.spec.ts`: 1 passed (9.2s) — queued answers are taken
    back with their questions by ArrowUp.
- Stress repeat of both new browser cases (`--repeat-each 3`, 6 runs):
  OH_CPU_THROTTLE=4, OH_REPLY_DELAY_MS=250, OH_REPLY_SEED=arrow-up-race,
  OH_TIMEOUT_SCALE=3 — 6 passed (2.2m).
- `python3 scripts/generate-ui-reference.py --check`,
  `python3 scripts/validate-project-view.py` and `git diff --check`: passed.
- No Go or daemon code changed; the synthetic browser host exercised the real
  gateway, daemon controller and fake Pi.

## Decisions for later review

- Use the existing `onRestoreQueue` path rather than a second recall branch,
  and let it return its promise so the Composer can guard an in-flight restore
  across both the button and the key.
- Consume ArrowUp over a shown queue even when restore is disabled, so a stale
  or temporarily unconfirmed queue never turns into a history copy.
- Leave the starting-Pi held-message take-back with Stop, since the queue card
  button does not serve those bubbles.

## Changelog

- Pressing ↑ in an empty message field takes waiting steering or follow-up
  messages back to the field for editing, as the queue card's button does,
  without recalling a history copy when a message has just been delivered.
