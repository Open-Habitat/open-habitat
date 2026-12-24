---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: high
provenance: other
provenance_detail: Observed during pre-release testing
source_ref: taskfleet:01makskhz65bc47dx0ckvmmavv/lab-finding:4
originating_run: 01makskhz65bc47dx0ckvmmavv
originating_run_kind: spinoff
preparation: ready
---

# Report refused question calls as errors

## Description

Ask an agent to open two questions. An open call with a model-supplied entry key is refused as an ordinary tool response, and the agent can claim the questions were recorded. Ignore harmless extras; for calls that really cannot run, report an error naming the offending field and showing a usable call.
