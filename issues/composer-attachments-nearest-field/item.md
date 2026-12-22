---
created: 2026-12-22
updated: 2026-12-22
type: bug
reporter: jari
status: testing
priority: normal
lane: composer-attachments-nearest-field
preparation: ready
---

# Pending attachments sit above the open-questions bar instead of next to the message field

_Source: chat_

## Description

Above the message field, a pending attachment chip (screenshot thumbnail and file name) is rendered above the conversation's asset counters and the open-questions bar. Observed on a pilot installation, desktop width: order from top is attachment chip, asset counters (code/files), "N avointa kysymystä" bar, message field. The attachment belongs to the message being written, so it is separated from the field by unrelated conversation-level rows.

## Expected

The pending attachment chips sit directly above the message field, closest to it: asset counters and the open-questions bar come above the attachments. Same on phone width.

## Acceptance Criteria

- [x] Attachment chips are the row immediately above the message field whenever open questions or other composer-adjacent rows are present.
- [x] Browser test at desktop and phone width asserting the vertical order.

## Comments

### 2026-12-22T12:40:04Z · @agent

Moved the shared draft attachment row below the asset counters and open-questions bar, directly above the field. The host-backed ordering test fails against the old layout and passes with the fix at 1440 px and 390 px. Both touched Playwright specs passed three runs, including lab spacing and alignment at four widths. Web check, typecheck, and 87 focused tests passed.
