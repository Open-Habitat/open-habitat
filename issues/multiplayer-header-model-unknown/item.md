---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: low
provenance: other
provenance_detail: trial of the installed product on a disposable server
source_ref: taskfleet:01majcaxkyjkzk2q428p86re8r/finding:multiplayer-header-model-unknown
originating_run: 01majcaxkyjkzk2q428p86re8r
originating_run_kind: spinoff
---

# A multiplayer conversation's header says the model is unknown

## Description

**Steps.** The site declares a model for multiplayer. Alice starts a multiplayer conversation and looks at its header before the agent has answered.

**Expected.** The header names the model the conversation runs on. It is fixed when the conversation is started.

**Observed.** *Model unknown*.

**Cause.** The host leaves the chosen model out of the conversation's state when it is a multiplayer one, so the browser has nothing to show until Pi has started and reported its own. A model named with its release date (`claude-haiku-4-5-20251001`) stays unknown even then when the person's own model catalog does not list it.
