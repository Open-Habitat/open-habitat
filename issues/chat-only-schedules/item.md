---
created: 2026-12-13
updated: 2026-12-13
type: feature
reporter: conductor
status: open
priority: normal
provenance: other
provenance_detail: interactive-only-model-routes implementation part
source_ref: issue:interactive-only-model-routes/part-a
lane: chat-only-limits
lane_seq: 1
preparation: ready
---

# Chat-only models: schedules check the model and pause with the reason

## Description

Part (a) of `interactive-only-model-routes` (ADR 0046, prototype rounds 1–3; Jari chose Seuraukset, Keskustelussa, Viestissä). The daemon checks the effective route of a schedule on creation, change, resume and every run; a chat-only route pauses it (`paused_by: "model"`) with the reason and model in its runs; the browser's schedule row shows why and lets the person set the schedule's own model (round 2, Keskustelussa); resume at the next normal occurrence without replay.
