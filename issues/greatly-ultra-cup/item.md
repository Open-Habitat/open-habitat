---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mavbrh4c6n1mqpk16efsg97b/workspaces-restore-feedback
originating_run: 01mavbrh4c6n1mqpk16efsg97b
originating_run_kind: spinoff
---

# Workspaces does not explain an unsuccessful restore

## Description

On the Workspaces page, restoring a hidden workspace can fail without telling the person. The workspace returns to the hidden list, but there is no message saying the restore was not saved. Restoring from the workspace's own page reports that outcome.

Reproduced with the synthetic browser host on the shell-graduation branch: hide a workspace, open Workspaces → Hidden, and click Restore while the restore POST is interrupted before it reaches the host but subsequent reads still work. Once the next read confirms the workspace is still hidden, the hidden row returns and no error appears. The Workspaces page in v0.2.0 with the shell switch on uses the same restore handler and has no restore-error presentation; the browser reproduction above was run on the graduation branch.
