---
created: 2026-12-16
updated: 2026-12-21
type: bug
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01m9z7mszcyjfjs7b7t0fkwg71/report:settings-saved-api-key-label
originating_run: 01m9z7mszcyjfjs7b7t0fkwg71
originating_run_kind: spinoff
lane: i18n
---

# Settings shows technical jargon for a saved API key without a suffix

## Description

In Settings › AI, a saved API key with no available suffix is shown as “ei kirjaimellinen avain” (“not a literal key”). This occurs when the credential response reports `present: true` and `suffix: null`. The row should say the key is saved in normal text, and keep the existing masked display when a suffix is available. The replacement dialog should also explain the action without referring to a missing suffix.
