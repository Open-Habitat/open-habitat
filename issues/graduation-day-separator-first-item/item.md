---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: high
provenance: other
provenance_detail: v0.1.11 clean gate failure (attempt 2)
source_ref: taskfleet:01m8sxcz1tfw73zvv55873gmy5/gate-finding:graduation-day-separator-first-item
originating_run: 01m8sxcz1tfw73zvv55873gmy5
originating_run_kind: spinoff
lane: v0111-gate-fixes-2
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Day separator in front of the first message hides the worker brief and makes the first message jump

## Description

## Description

Since faeb2adb7 ("graduate seven experimental features") day separators are always on. The timeline now puts a day-separator item in front of the first message, and two places assumed the first item is the first message:

1. **Worker view loses its brief card.** `web/src/app/SpinoffConversation.tsx` (around line 293) turns `list[0]` into the brief only when `list[0]?.kind === "user"`. With a separator first, the worker's brief renders as an ordinary message and `[data-voice="brief"]` is absent.
2. **The first message of a new conversation jumps 23 px.** The pending (optimistic) message has no saved time, so no separator; when the saved entry arrives with its timestamp a separator is inserted above it and the message moves down 23 px, at both 1440 and 390 widths, whether the conversation was still being created or already opened. This is exactly the jump `lab-first-message-flicker` guards against.

## Observed

v0.1.11 release gate on 7c3686a78 (clean CCX43 VM), and on the held VM 3/3 focused runs each:

- `web/tests/worker-view.spec.ts:50` — `expect(locator('[data-voice="brief"]')).toHaveCount(1)` received 0 (line 184).
- `web/tests/lab-first-message-flicker.spec.ts:54` — all four variants (1440/390 × creating/opened): `Math.max(...ys) - Math.min(...ys)` = 23, expected < 1 (line 287).

The same specs at d54fcc1c5 (the parent of faeb2adb7, rebuilt on the same VM) pass 4/4 and 4/4.

## Expected

The brief card is found regardless of a leading separator, and a first message does not move when its saved time arrives (reserve the separator's place, or omit it for the first message of a conversation that starts today, or place it so the message does not shift). Blocks v0.1.11.
