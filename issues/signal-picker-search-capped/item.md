---
created: 2026-12-11
updated: 2026-12-12
type: bug
status: open
priority: normal
provenance: ai-review
source_ref: taskfleet:01m9httnwbnekq8khcfgx2wk44/review-finding:sha1:47f554b610db3dd512fcb28d9be640ada3b8b89c
review_source: ai-review
originating_run: 01m9httnwbnekq8khcfgx2wk44
originating_run_kind: spinoff
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_confidence: high
review_severity: high for the feature goal
review_target: Signal chat picker code diff (b21f8f0fd)
labels:
- ai-review-model:claude-fable-5-2
- ai-review-model:gpt-6-astra
related: ['@signal-chat-picker-numbers-no-names']
lane: messaging-apps
blocked_by: ['@messaging-signal-linked-device']
preparation: ready
---

# Signal picker search misses conversations outside its 128-row window

## Description

## Description

Search in the Signal chat picker filters only the rows already in the dialog. With more than 128 eligible direct conversations, a valid conversation below the server cutoff cannot be found by typing its exact name. The dialog gives no indication that some chats are outside the search. Groups also fit only in the remaining slots.

## Evidence

`internal/secrets/signal_adapter_linux.go` builds the eligible catalog and truncates it to `maxChats` before sending the adapter frame. `web/src/components/MessagingSettings.tsx` filters `view.chats`, not the complete eligible set. `TestSignalAdapterBoundsChats` supplies 200 synthetic eligible contacts and shows that the adapter returns only 128; a name such as `Contact 199` never reaches the browser.

## Expected

Searching for an eligible conversation can find it even if it is outside the initial list. Keep request and response sizes bounded, and do not treat a chat being outside a displayed page or search result as a reason to revoke an existing permission. If full search is intentionally unavailable, make the list limit clear rather than implying all chats were searched.

## Decisions

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted, after messaging-signal-linked-device.
