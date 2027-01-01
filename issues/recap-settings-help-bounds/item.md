---
created: 2026-12-25
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mansex6v4pxvxgj8yjxg3zyn/fact-check:recap-settings-help-bounds
originating_run: 01mansex6v4pxvxgj8yjxg3zyn
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 283d2ac8f
  summary: 'cli: agent command help carries the details of each act'
---

# Recap settings help gives the wrong delay bound and omits off

## Description

`open-habitat agent recap-settings update --help` describes `delay_seconds` as 60–540 and the levels as short, standard, thorough and custom. The daemon accepts 60–3600 seconds and also the level `off` (`internal/daemon/recap_settings_linux.go`), as the Settings page offers. An agent asked to turn the automatic recap off, or to delay it longer than nine minutes, is told by the help that it cannot.

Expected: the help in `internal/cli/help.go` states the same levels and bounds as `contracts/v1/recap-settings.schema.json`.

## Resolution

### 2027-01-01T23:12:05Z · @issuectl

Already fixed on main by 283d2ac8f, which corrected the delay bounds and off level and added TestRecapSettingsHelpMatchesContract.
