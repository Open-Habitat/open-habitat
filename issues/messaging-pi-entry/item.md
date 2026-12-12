---
created: 2026-12-10
updated: 2026-12-12
type: task
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01m9gpzb95jd67xkqcev20awba/remaining:messaging-pi-entry
originating_run: 01m9gpzb95jd67xkqcev20awba
originating_run_kind: spinoff
lane: messaging-apps
blocked_by: ['@messaging-signal-linked-device']
preparation: ready
---

# Register the messaging MCP relay in the person's Pi configuration

## Description

## Problem

The agent's messaging tools exist (`open-habitat mcp-relay messaging --app signal|whatsapp`, an MCP stdio server in `internal/msgmcp` that sends typed requests to the companion's person-UID-only use socket), but nothing registers them in the person's Pi configuration. The daemon's integrations catalog writes MCP entries for Microsoft and IPRally (`internal/daemon/integrations/microsoft_server_linux.go` `microsoftAreaEntry`, `pi_mcp_linux.go`), and has no messaging entry.

## When it matters

As soon as a messaging adapter is qualified and enabled (`messagingRuntimes` in `internal/secrets/messaging_host_linux.go` is empty in releases today), a person who links a device and selects chats in Settings will find that their agent has no `list_chats`, `read_chat` or `send_message` tools, because Pi was never told about the relay.

## What has to be decided

The daemon cannot read the companion's control listener (gateway-only by design, ADR 0043), so it cannot ask whether an app is linked. Options: register the entry whenever the installation enables an app (a fact the daemon would need from installation configuration, not from the companion), or add a typed status operation to the use plane that the daemon may read as the person. Registering it unconditionally would show tools that only ever answer `messaging_unavailable`.

## Direction

Decide the enablement signal, then add the catalog entry with a description that states the tools read selected chats as external data and send in the person's name without per-call confirmation. Belongs with the first qualified adapter or `messaging-settings-link-flow`.

## Decisions

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted, after messaging-signal-linked-device.
