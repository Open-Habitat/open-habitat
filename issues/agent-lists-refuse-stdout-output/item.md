---
created: 2026-12-25
updated: 2027-01-02
type: bug
status: open
priority: normal
provenance: other
source_ref: taskfleet:01mansex6v4pxvxgj8yjxg3zyn/fact-check:agent-lists-refuse-stdout-output
originating_run: 01mansex6v4pxvxgj8yjxg3zyn
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Four agent lists refuse --output - though their help offers it

## Description

`open-habitat agent notice list`, `view list`, `file list` and `wake list` advertise in `--help` that `--output` takes a new FILE.jsonl or `-` for JSONL on stdout. All four refuse `-` as `invalid_arguments` (the parsers accept only a `.jsonl` suffix), while the other list commands accept it.

Reproduce: `open-habitat agent view list --output - --json` exits 1 with "--output requires a new FILE.jsonl path".

Expected: the four commands stream records like the others (`writeRowsOutput` already handles `-`). `notice list` also adds `has_more` to the file reply, which a stream has no place for, so that needs a choice. When fixed, remove the exception sentence from the agent skill's "Large output" paragraph.

Code: `internal/cli/notices_linux.go`, `views_linux.go`, `fileoffers_linux.go`, `wake_linux.go`; the shared help text is in `internal/cli/help.go`.
