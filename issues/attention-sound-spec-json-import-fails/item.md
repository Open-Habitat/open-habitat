---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed during synthetic browser regression checks
source_ref: taskfleet:01mb54r9qj8c3caf4m2a12wwsx/lab-observation:sound-spec-json-import
originating_run: 01mb54r9qj8c3caf4m2a12wwsx
originating_run_kind: spinoff
---

# Playwright cannot discover the attention-sound browser spec on Node 22

## Description

With the repository web dependencies installed and Node 22.23.2, run `cd web && node node_modules/@playwright/test/cli.js test tests/attention-sound.spec.ts --list`. Discovery fails before a browser starts: `internal/experimental/catalog.json` needs a JSON import attribute. The spec imports the app settings index, which Vite accepts but Playwright loads through Node. This can prevent a suite that includes the file from running at all. Make the ordinary Playwright discovery path load the sound checks without changing the app catalog.

## Comments

### 2026-12-31T08:01:45Z · @worker

Main already contains the repair in `0b5bc8300`. After rebasing onto it, Playwright discovered the spec and all three targeted sound-preview journeys passed on Node 22. Recommend closing this intake item rather than scheduling it.
