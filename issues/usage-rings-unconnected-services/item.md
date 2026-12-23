---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:usage-rings-unconnected-services
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
---

# Usage rings for AI services the person has not connected

## Description

## Steps

1. Use an account whose only AI credential is an OpenAI API key.
2. Open the usage menu and Settings › Usage.

## Expected

Usage only for services the person has connected. When usage cannot be read, the row says why.

## Observed

Four usage rings: Claude, Codex, OpenCode Go and Antigravity, with warning or unknown marks. "No usage data" gives no reason.
