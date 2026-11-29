---
created: 2026-11-10
updated: 2026-11-29
type: feature
reporter: jari
status: testing
priority: high
provenance: other
provenance_detail: Jari 10.11.2026, Contoso pilot; split from m365-teams-files-and-messages direction 2
source_ref: taskfleet:01m72a87fs3bc4k0f73bdsg4sa/split:m365-teams-messages
originating_run: 01m72a87fs3bc4k0f73bdsg4sa
originating_run_kind: spinoff
lane: m365-teams
lane_seq: 1
preparation: ready
---

# Microsoft 365: the agent cannot read the person's Teams chats and channel messages

## Description

Jari, 10 Nov 2026 (Contoso pilot): a person's agent cannot reach the person's
Microsoft Teams chats or channel messages. This was direction 2 of
`m365-teams-files-and-messages`. Direction 1, Teams channel files, landed
there; Jari decided that messages wait for their own design.

Current state: the Microsoft 365 integration syncs OneDrive, followed
SharePoint sites and joined Teams' libraries (rclone), and gives the agent
Outlook mail, calendar and contacts through ms-365-mcp-server
(`--preset mail,calendar,contacts`, `internal/daemon/integrations/microsoft_linux.go`).
No Teams chat or channel-message tool is offered, and the levels
(`microsoftLevelScopes`) request no `Chat.Read`/`ChannelMessage.Read.All`.

To design with Jari:
- Read-only reach to chats and channel messages, either through the MS 365
  MCP server's Teams tools or Graph directly.
- `ChannelMessage.Read.All` and similar scopes need administrator consent
  in most tenants, so this is a per-tenant decision with a visible
  administrator request (compare the Atlassian card), and it decides which
  levels carry these scopes.
- What the agent may read on the person's behalf (all chats, or chosen
  ones) is a product and privacy decision.

### 2026-11-28 · @jari (via conductor)

Not implemented yet; it should be. Design and build it (design first, levels and privacy, then implementation).

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: Teams sending belongs with mail sending (level becomes 'Kaikki paitsi viestien lähetys'); the agent sees all chats and channels without a separate choice; Täysi sends Teams messages in v1 (each send asks). Approved for implementation on top of ms-365-mcp-server 0.191.0 (landed). He thought a pilot already had Teams messages: it has Teams channel files only; messages need new scopes and the organisation's re-consent.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026 (2): top priority; the goal is that the pilot organisation's people can read Teams chats and channel messages. After landing, the pilot needs a release and its administrator's re-consent.

## Decisions

### 2026-11-29T20:17:14Z · @jari

(via conductor) Jari 29.11.2026: the rewritten Teams agent text (843e186cd) is proofread and approved for the pilots.
