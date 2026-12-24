---
created: 2026-12-24
updated: 2026-12-24
type: task
reporter: jari
status: testing
priority: normal
preparation: ready
provenance: maintainer
lane: server-browser
lane_seq: 2
---

# Which browser when Google Chrome is not available

## Description

When Google Chrome cannot be installed (its package server is unreachable, or on Linux arm64), which other browser could the server browser use? Maintainer, 24.12.2026: if it has to be another browser, then another. Investigate before building.

## Acceptance Criteria

- [ ] A recommendation backed by a trial of the server browser's own needs: sandbox, profile, display streaming, remote debugging pipe, uploads, updates, security fixes, architecture, licence and a source reachable from mainland China.
