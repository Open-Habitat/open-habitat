---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: read-tool-fs
lane_seq: 1
preparation: ready
closed: 2026-12-03
---

# Agent read tool cannot see files the agent's own shell just wrote

## Description

Report from a production deployment (anonymized). In a browser conversation,
the agent writes a PNG with a shell command (e.g. `ffmpeg … ~/attachments/x.png`,
or under a workspace's ignored output directory). `ls -la` in the same shell
shows the file. The agent's file-read tool on the same absolute path returns
`ENOENT`. This happens for files under the workspace and under
`~/attachments`, for both newly written and copied files. Files the person
attached still read fine.

Expected: the read tool sees the same filesystem as the agent's shell, so the
agent can inspect images it renders, for example video stills.

## Acceptance Criteria

- [x] A read in the same assistant message as the shell command that writes the file sees it, under the workspace and under `~/attachments`, for text and images (native daemon test).
- [x] What the agent's tools may read is unchanged, and a person's own tool override keeps precedence.
