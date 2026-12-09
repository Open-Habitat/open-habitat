---
created: 2026-12-02
updated: 2026-12-09
type: feature
reporter: jari
status: done
priority: normal
preparation: ready
provenance: chat
lane: cross-workspace-links
lane_seq: 1
closed: 2026-12-09
---

# File links into another workspace open in the file browser

## Description

Jari (2.12.2026): file links that point into another workspace (another repository under `~/src`) do not open; today only workspace-relative paths of the conversation's own workspace open in the file browser, and the agent guide tells agents to name a sibling workspace in words instead (`internal/daemon/host-context.md`). Jari wants the file browser to be able to open any of the person's files, and the agent to put a real link to them, whichever repository they are in.

## Acceptance Criteria

- [x] A file reference in an agent message that names a file in another workspace of the same person (absolute path, `~/src/<workspace>/…`, or a workspace-qualified form) opens that file in the file browser, with line ranges like workspace-relative references.
- [x] Which of the person's files may open this way, and what happens to a path the person cannot read or that lies outside what the file browser serves, is decided and recorded (no other person's files; no new authority).
- [x] The agent guide says how to link a file anywhere, replacing "named in words".
- [x] Specs cover a cross-workspace link and a refused path.
- [x] Any file the person's Unix user can read opens for viewing from a link by its absolute or `~/` path (Jari 2.12.2026): workspace files in the editor, others in a read-only viewer with path and line range; an unreadable path says so; only regular files outside pseudo-filesystems, with a size cap.

## Decisions

### 2026-12-02T09:26:18Z · @jari

(via conductor) Jari 2.12.2026: links open any file the person's Unix user may read, for viewing; the kernel's permission is the boundary, not the home directory or the workspaces.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
