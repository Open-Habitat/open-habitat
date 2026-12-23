---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: testing
priority: low
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:sent-agent-message-stays-queued
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
---

# A sent agent message still reads as waiting in the queue after the receiver has answered

## Description

## Steps

1. Let an agent send a follow-up message to another conversation while that conversation is busy.
2. Wait until the receiver has read and answered it. Reload the sender's conversation.

## Expected

The sent row says nothing that is no longer true.

## Observed

The row keeps saying in the present tense that the message is in the queue.

## Cause

The row shows the send command's own saved receipt, and history has no later fact about the receiver. This is so for every follow-up, not only after a race. A message held for a stopped receiver has the same fault.
