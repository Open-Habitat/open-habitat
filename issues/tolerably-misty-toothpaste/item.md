---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: browser-cli-friction
lane_seq: 1
preparation: ready
closed: 2026-12-03
---

# browser screenshot reports an existing --name as an uncertain action

## Description

## Description

Report from a production deployment (anonymized). Running
`open-habitat agent browser screenshot --name x.png` again with the same name
returns `browser_action_uncertain: "screenshot failed or timed out; it may
have acted… cannot create output; choose an unused --name"`.

This is a deterministic input error, so the expected result is
`invalid_arguments` (or an explicit overwrite option), not "may have acted".
