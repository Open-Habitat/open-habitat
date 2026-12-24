---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: high
provenance: ai-review
source_ref: taskfleet:01mak83bfyj172p1enq6wsrxbg/review-finding:sha1:9ea6631ede49d56ec723fefb8890bd5214669fb9
review_source: ai-review
originating_run: 01mak83bfyj172p1enq6wsrxbg
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: low
review_target: 6599cea9a..d03a059bb
preparation: ready
---

# Keep earlier backups when a cloud folder is initialized again

## Description

A new first sync for a cloud folder can overwrite an earlier backup for the same relative file. The copies moved aside at a first sync may be the only copies of unsynced local edits. Starting a new first sync after a change of access or sync direction must not destroy earlier backups.

## Evidence

`runInitialMirror` in `internal/daemon/integrations/level_linux.go` passes a per-root `--backup-dir` for a new first mirror. The Google and Dropbox initial bisync commands also use fixed per-root backup paths. A rule-interrupted mirror retry already gets a separate directory, and distinct Dropbox roots no longer share one, but two new first syncs of the same root can still use the same path.

This was verified without a provider account with the pinned rclone: run `sync` from an empty synthetic cloud directory to a local directory containing `notes.txt`, with a third directory as `--backup-dir`. Recreate local `notes.txt` with different bytes, then run the same sync again. The backup directory contains just one `notes.txt`, with the second version. It no longer contains the first version.

## Acceptance criteria

- Give each new first sync of a root its own backup location, keeping previous backup directories untouched. Choose how Settings and agent guidance tell the person where earlier backups are.
- Demonstrate two first copies for one root with different versions of the same local-only file and verify that both backup versions survive.
- Keep ordinary steady sync and existing backups unchanged.
