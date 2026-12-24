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

## Comments

### 2026-12-24T12:26:13Z · @conductor

24.12.2026: which browsers people in mainland China use matters for the choice. StatCounter, desktop page views, November 2026: Chrome 52.6 %, Edge 26.2 %, 360 Safe 9.6 %, Safari 3.4 %, QQ 2.9 %, Firefox 2.3 %. Brave is not listed. So Edge, not Brave, is the first alternative to try there on amd64; Brave stays a candidate for arm64, where Edge has no package. 360 and Qianxin have Linux packages, but no current engine version or update source was found. A person there should try the package servers of Google, Microsoft and Brave in one go.
