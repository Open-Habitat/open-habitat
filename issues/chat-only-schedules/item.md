---
created: 2026-12-13
updated: 2026-12-13
type: feature
reporter: conductor
status: done
priority: normal
provenance: other
provenance_detail: interactive-only-model-routes implementation part
source_ref: issue:interactive-only-model-routes/part-a
lane: chat-only-limits
lane_seq: 1
preparation: ready
closed: 2026-12-13
---

# Chat-only models: schedules check the model and pause with the reason

## Description

Part (a) of `interactive-only-model-routes` (ADR 0046, prototype rounds 1–3; Jari chose Seuraukset, Keskustelussa, Viestissä). The daemon checks the effective route of a schedule on creation, change, resume and every run; a chat-only route pauses it (`paused_by: "model"`) with the reason and model in its runs; the browser's schedule row shows why and lets the person set the schedule's own model (round 2, Keskustelussa); resume at the next normal occurrence without replay.

## Acceptance Criteria

- [x] Check the resolved model at creation, selection or workspace edits, resume and every run. Record and pause when the attempted model is chat-only.
- [x] The schedule row names the refusal and lets the person repair the model without resuming or changing their conversation model.
- [x] Record test and independent review results in [result.md](result.md).
