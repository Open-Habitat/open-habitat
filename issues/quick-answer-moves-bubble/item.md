---
created: 2026-12-23
updated: 2026-12-24
type: bug
status: untriaged
priority: low
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:quick-answer-moves-bubble
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
---

# Quick answers move the person's message up and back down

## Description

## Steps

1. Open an existing conversation and send a message that gets a short, quick answer.
2. Follow the message bubble frame by frame.

## Expected

The bubble does not move back and forth, unless the movement belongs to the agreed conversation layout.

## Observed

The bubble moves up by about 59 px when the work row appears, and 45 to 61 px down when the answer is done and the message field shrinks. Seen in four of four sends.

## Decisions

### 2026-12-24T02:59:40Z · @jari

(via conductor) Jari 24.12.2026: yes, make a prototype where the message stays in place.
