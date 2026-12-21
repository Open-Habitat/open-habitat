---
created: 2026-12-20
updated: 2026-12-21
type: improvement
status: testing
priority: normal
provenance: other
provenance_detail: Verified launch coverage gap during implementation
source_ref: taskfleet:01ma9evpx3rgg2mqymwwqyn5mz/follow-up:site-text-native-agents
originating_run: 01ma9evpx3rgg2mqymwwqyn5mz
originating_run_kind: spinoff
lane: site-rules-text
preparation: ready
commits:
- hash: b8518c38d
  summary: give shipped native Pi the published site guidance
---

# Give Taskfleet workers and terminal Pi the published site guidance

## Description

An administrator can publish rules across workspaces, but opening the same workspace through a Taskfleet worker or terminal `pi` silently leaves those instructions out. Browser-owned Pi receives them through the daemon's `host-context.mjs` launcher hook (`internal/daemon/pi_rpc_linux.go`). The shipped worker/terminal Pi launcher (`runtime/core/agent-bin/pi`) loads a different set of extensions; it does not load that guide or the site text. A personal Pi executable can also take precedence on PATH. The current UI discloses this gap.

## Acceptance criteria

- Establish and document which shipped Taskfleet, terminal Pi and other native harness entry points can be covered without mutating personal configuration or widening trust.
- For the supported entry points, use the same validated root-owned site-rules projection and preserve the order Habitat → published text → personal instructions → workspace `AGENTS.md` in an actual model request. Do not imply that unmanaged binaries get the guidance or that the text blocks material.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).
