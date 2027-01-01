---
created: 2026-12-25
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
source_ref: taskfleet:01mansez8tz74zajh2tmydmhrs/settings-integrations-name
originating_run: 01mansez8tz74zajh2tmydmhrs
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Agent texts send people to a Settings section that does not exist (Integrations)

## Description

Agents and administrators are told to use "Settings → Integrations", but Settings has no section with that name. Accounts are in *Data for agents* (*Tiedot agenteille*, `/settings/agent-data`), and Gitea, GitLab and GitHub in *Code hosts* (*Koodipalvelut*, `/settings/code-hosts`).

A person whose sign-in has expired can therefore be sent to a page they cannot find.

The old name remains in:

- `internal/daemon/integrations/`: the generated `personal-data` skill (`skill_linux.go`, `grant_linux.go`, `google_linux.go`, `dropbox_linux.go`, `microsoft_linux.go`) and its golden files under `testdata/remote-mcp/`
- `internal/msmcp/mux_linux.go`, `internal/msmcp/areas.go` and `internal/msgmcp/microsoft_linux.go`: Microsoft tool errors
- `internal/daemon/ui-skill/SKILL.md`: the IPRally paragraph
- `internal/cli/agent_linux.go` and `internal/daemon/slack-extension.mjs`: "Integration Settings"
- `docs/operations.md`

The guide every conversation starts with (`internal/daemon/host-context.md`) already uses the right names.
