---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majcavqqhhncdx5g4qazbkr9/trial-finding:onboarding-route-local-sign-in
originating_run: 01majcavqqhhncdx5g4qazbkr9
originating_run_kind: spinoff
---

# Onboarding route in Settings lists GitHub steps on a local sign-in server

## Description

## Steps

1. On a server with local sign-in, a person who has not finished onboarding opens `/settings` or `/shares`.
2. An administrator opens Server administration › Onboarding and looks at the new person's route.

## Expected

The passkey route: passkey, AI account, agent instructions, as `/workspaces` shows it.

## Observed

The settings frame lists GitHub and repository steps as done and numbers the AI account third. The administrator's preview lists GitHub and repositories too.
