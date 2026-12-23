---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:schedule-model-raw-id
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
closed: 2026-12-23
---

# The schedule page shows raw model ids and asks to choose a model that is already chosen

## Description

## Steps

1. Create a schedule with its own model, for example `openai/gpt-6-luna`.
2. Open the schedule page.

## Expected

The model by its name, as in the model pickers, and a control that offers to change it.

## Observed

The list, the settings and the runs show the id, and the button still says "Choose a model for this schedule".
