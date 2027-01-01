---
created: 2026-12-25
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mansex6v4pxvxgj8yjxg3zyn/fact-check:agent-lists-refuse-stdout-output
originating_run: 01mansex6v4pxvxgj8yjxg3zyn
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 84ea14408
  summary: 'cli: stream the four agent list exports with --output -'
- hash: f498ef422
  summary: 'docs(agent): rewrite the environment guide, agent skill and companions'
---

# Four agent lists refuse --output - though their help offers it

## Description

`open-habitat agent notice list`, `view list`, `file list` and `wake list` advertise in `--help` that `--output` takes a new FILE.jsonl or `-` for JSONL on stdout. All four refuse `-` as `invalid_arguments` (the parsers accept only a `.jsonl` suffix), while the other list commands accept it.

Reproduce: `open-habitat agent view list --output - --json` exits 1 with "--output requires a new FILE.jsonl path".

Expected: the four commands stream records like the others (`writeRowsOutput` already handles `-`). `notice list` also adds `has_more` to the file reply, which a stream has no place for, so that needs a choice. When fixed, remove the exception sentence from the agent skill's "Large output" paragraph.

Code: `internal/cli/notices_linux.go`, `views_linux.go`, `fileoffers_linux.go`, `wake_linux.go`; the shared help text is in `internal/cli/help.go`.

## Resolution

### 2027-01-01T23:11:59Z · @issuectl

Already fixed on main: 84ea14408 made the four commands accept --output - and omit has_more on stdout; f498ef422 removed the skill's exception paragraph.
