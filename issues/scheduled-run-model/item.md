---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: conductor
status: done
priority: high
provenance: chat
source_ref: chat:conductor-0812/scheduled-run-model
lane: unlaned
preparation: ready
closed: 2026-12-08
---

# Choose the model of a scheduled run

## Description

Maintainer request: a scheduled run can name the model its runs use. Today every run uses the default model. The agent sets it when it creates or changes a schedule (CLI), and the Ajastukset view shows each schedule's model. Without a choice, runs keep today's behaviour. Agreed next action: implement.

## Resolution

### 2026-12-08T06:50:15Z · @issuectl

Implemented and verified with focused daemon, CLI, contract and web checks plus three runs of the scheduled-runs browser spec. The run history keeps the launch selection across schedule edits.
