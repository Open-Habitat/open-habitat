---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9ptgzpbn227xnrpkzc899pb/review-finding:since-away-frozen-row-keys
review_source: ai-review
originating_run: 01m9ptgzpbn227xnrpkzc899pb
originating_run_kind: spinoff
labels:
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: P2
review_target: web/src/app/useNewSinceAway.ts
preparation: ready
lane: unread-navigation
closed: 2026-12-14
---

# Loading older history can strand the unread divider and jump

## Description

The return divider can disappear, leaving its unread jump without a target,
after loading older history. A tool result initially renders on its own if the
newest history page omits its call. If that result heads the unread batch,
loading the page containing the call moves the result into the assistant turn.
The batch still refers to the former standalone result row, so the separator and
jump cannot find it and seeing the replacement turn does not clear the old mark.

Source-confirmed scenario, not yet replayed in a browser: save a checkpoint after
an assistant entry with multiple calls and before two of its tool results.
Reopen with the checkpoint and results in the newest page but the calls in the
older page. The divider starts at the first orphan result. Load the older page:
the turn now owns both results, but the batch still targets the first orphan.

Expected: after paging, keep the divider and jump reachable and acknowledge the
unread batch item when the turn that now contains it has been seen. The batch
need not absorb new live arrivals.

## Acceptance Criteria

- [x] After older paging, the divider and downward jump follow the newly grouped turn; the turn's dwell acknowledges both results without reading the unrelated message.

## Triage analysis

**Verdict: confirmed. Severity: P2 (normal).** In a tool-heavy conversation,
loading older history can remove the return divider and hide the unread jump
even though the unread turn is still below the viewport. If other unread rows
survive, the jump can still reach those rows but skips the regrouped turn. No
transcript content is lost, and manual scrolling still works. The failure
requires a return checkpoint and a page boundary between a call and its
results, so it does not affect ordinary short returns.

**Repro status: reproduced in Chromium against the synthetic host and the real
history pager at `ac1c65612`.** Open a synthetic transcript while its last
entry is the first result of a three-call assistant entry. The browser saves
that result as the checkpoint. Leave, then extend the transcript with the other
two results, 498 short call/result pairs and a final reply. On return, the
unmodified 1,000-entry cap leaves the checkpoint as the oldest entry and the
three-call entry on the older page. The divider sits before the first unread
orphan, both orphan rows are marked unread, and the jump is visible. Click
**Older history**: both orphans join the turn, the divider and unread jump
vanish, and the replacement row has no unread mark even with its end below the
viewport. Scrolling to its end and letting the dwell timer fire still advances
the stored checkpoint. No history response or checkpoint was mocked. The
ordinary 100-message limit usually binds first; `history_window_linux.go` and
`history_linux.go` also enforce entry and response-byte limits, neither of
which preserves call/result groups.

**Cause and affected area:** `savedTimeline` in `web/src/app/HistoryView.tsx`
replaces standalone result keys with the owning turn's first entry key when
the calls arrive. `useNewSinceAway` freezes the visit's row keys, and
`Conversation.tsx` uses those exact keys to render the divider and unread DOM
marks. Dwell uses the current row version for persisted progress, but clears
visit items only on an exact key match. So it can persist the read under the
turn's key while leaving the old visit items unacknowledged. `8881f6d2c` fixed
persisted read gaps and divider layout, not visit identity; `ec0b97d07` made
the downward jump count rendered unread rows below the fold, so the common
symptom now is a missing jump, not a clickable dead one. Reading-place recovery
has separate regrouping logic in `useReadingPosition.ts`; it does not remap
this batch.

**Minimum remedy:** Keep the opening batch fixed by native membership, but
project its members onto their current timeline rows for the divider, marks
and jump. Use the same ownership mapping for dwell so seeing a merged row
acknowledges every opening-batch item that it now represents. Map by actual
membership, not just `awayThrough` or a native index range: a turn can own
multiple results, and unrelated entries can lie between the call and its
latest result. Do not mark the replacement read on paging alone or add later
live arrivals to the opening batch. Leave persisted gap handling and daemon
pagination unchanged. Add a regression that checks the remapped divider and
jump before dwell and acknowledgement after dwell.
