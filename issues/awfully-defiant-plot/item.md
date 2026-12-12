---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: other
source_ref: lab-check:polku-vscode-390
lane: unlaned
preparation: ready
closed: 2026-12-12
---

# The Path folder list disappears in VS Code at 390 px after Keep VS Code

## Description

Open a workspace file in VS Code from a conversation link at desktop width, shrink the window to 390 CSS px and choose Keep VS Code. Press the file segment in Path or use the up row after the folder list appears. Expected: the selected folder or its parent stays open for browsing. Observed in two attempts: the listing was not visible after pressing the file segment or after navigating up; in one run a listing request was aborted. The same workspace and breadcrumb journey passed in desktop VS Code and narrow CodeMirror. Provenance other, detail lab check; originating_run=01m9n7wq96fh68f6z3mfyz7s3v, originating_run_kind=spinoff.

## Acceptance Criteria

- [x] After Keep VS Code at 390 CSS pixels, Path can reopen and show the parent folder even when a pending file-open reply arrives.
