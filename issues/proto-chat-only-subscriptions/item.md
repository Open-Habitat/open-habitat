---
created: 2026-12-13
updated: 2026-12-22
type: task
status: testing
priority: normal
preparation: ready
lane: chat-only-limits
lane_seq: 4
collision: [design-system/]
---

# Prototype quieter chat-only labels in Connect a subscription

## Description

Prototype only; queued, not authorized to start yet. Settings → AI → Connect a subscription (Kytke tilaus). Separate repeated chat-only pills between subscription buttons make it difficult to see which restriction belongs to which plan, especially when wrapping. Compare three options: (1) explain the restriction only in the following dialog before connection, (2) group restricted plans under one Chat only subheading, (3) put a warning triangle inside the same button as the plan name, with an explanation on hover, focus and touch. Compare wide and narrow layouts with both restricted and unrestricted plans. Preserve the explanation before commitment and existing policy. No changes to the conversation picker, launch behavior or production UI. Return the alternatives for a design decision.

## Comments

### 2026-12-21T21:22:23Z · @audit

Open only in Connect a subscription. `vain-keskusteluun-1` settled Seuraukset; rounds 2–3 covered schedules and workers. `bd6d87c91` did not settle wrapping: `AIConnections.tsx` still renders `ChatOnlyMark` beside each restricted quick control.

Compare where the limit appears before opening a plan: dialog only, one Chat only group heading, or a triangle inside the plan button with hover, keyboard focus and touch explanation. Use the same mixed unrestricted and restricted plans in one row and wrapping at phone width, then open a restricted plan. Keep `ChatOnlyUses` before commitment in all three, and leave the model picker and enforcement unchanged. These are AI plans, not the personal connection cards in `integraatiot-1` through `-3`.

### 2026-12-21T21:28:37Z · @prototype-worker

Round 1 is built (`result.md`, round `2026-12-21-vain-keskusteluun-tilaukset-1`). Next action: Jari picks a direction; preparation stays pending until then.

### 2026-12-22T12:54:05Z · @implementation

To try: in Settings → AI → Connect a subscription, point at Kimi Code or Qwen Token Plan, tab to its name, or tap its triangle. The triangle explains the restriction without opening the connection dialog. Press the name to find the full list before entering or saving a key. Other plans are unmarked and the ordering is unchanged; expand the existing other-services fold if needed.

Synthetic Chromium checks passed at 1440 and 390 px, including the Finnish and English Explain cards and the existing Save guard. Paired lab captures are in `.cache/lab/chat-only-subscription-warning/` (`subscription-warning-*`).

## Decisions

### 2026-12-22T12:40:56Z · @conductor

Jari 22.12.2026 on round 1: direction 1 Vasta ikkunassa. The provider buttons carry no chat-only mark; the limit is shown only in the connect dialog before the key is saved (the earlier Seuraukset list stays). Next action: remove the current list marks from production to match.

### 2026-12-22T12:41:09Z · @conductor

Jari 22.12.2026, correction to the previous entry: directions 1 and 3 together. A chat-only subscription's button carries the warning triangle (explanation on pointer, keyboard and touch, as in direction 3), and the full limit is read in the connect dialog before the key is saved (direction 1 / Seuraukset). No separate group (direction 2). Next action: implement this in production.
