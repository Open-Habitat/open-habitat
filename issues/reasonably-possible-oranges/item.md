---
created: 2026-12-03
updated: 2026-12-03
type: feature
status: open
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: browser-cli-friction
lane_seq: 2
preparation: ready
---

# browser type does not support contenteditable elements

## Description

## Description

Report from a production deployment (anonymized).
`open-habitat agent browser type --selector '[contenteditable=true]' …`
returns `browser_action_refused: expected_input_or_textarea`. Many sites use
contenteditable elements as their text fields, so the agent has to work
around it with `eval` and `execCommand('insertText')`.

Expected: `type` also replaces the content of a contenteditable element.
