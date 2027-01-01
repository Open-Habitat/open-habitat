---
created: 2027-01-01
updated: 2027-01-01
type: feature
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mb7w0jf6wamp19qv05y7wwx4/follow-up:atomic-file-replacement
originating_run: 01mb7w0jf6wamp19qv05y7wwx4
originating_run_kind: spinoff
---

# Replace a Microsoft file only if the selected version is still current

## Description

A person who asks an agent to replace a SharePoint or OneDrive file should not lose edits made by someone else while the upload is in progress. The managed file upload creates new files only; the existing routes are unchanged and do not provide a verified atomic replacement for a file sent in ranges.

Microsoft Graph documents `If-Match` when opening an upload session. That is not a condition on the later automatic final PUT, which is when the write becomes visible. The documented explicit commit example addresses a path; it does not establish an atomic check on the originally selected item by ID. A preflight check, even immediately before sending the final range, leaves a race.

Add a managed replacement only on backends where it can be conditioned on the exact item ID and the version the agent read. Require explicit replacement and a strong ETag; do not fall back to a name or overwrite. Use a disposable file to verify that an edit between opening the session and committing returns a precondition error and preserves the newer file. Check rename/move and deletion before commit as well. If a backend cannot guarantee this, keep managed replacement unavailable there.
