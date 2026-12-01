---
created: 2026-12-01
updated: 2026-12-01
type: feature
reporter: jari
status: testing
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, conductor conversation
lane: unlaned
---

# IPRally integration (patent search) for each person's agent

## Problem

Pilot organisations need their agents to search patents with IPRally, as
well as possible (Jari 1.12.2026: "the one that really has to be added").
IPRally offers a remote MCP server (`https://mcp.iprally.com/mcp`) with
per-user OAuth: each person signs in with their own licensed IPRally account.
An operator has run it this way for a pilot's chat assistant (per-requester
OAuth through a public callback; a sign-in expired once and had to be
renewed).

## Direction

A first-class Open Habitat integration: the person connects IPRally in
Settings › Integrations with their own account (OAuth), the agent reaches it
through the MCP area pattern, renewal and expiry are visible and recoverable,
and the agent's instructions say what IPRally is good for and how to use it
well. Build it on a shared "remote MCP with per-person OAuth" path so that
Airtable (`airtable-integration`, also an official remote MCP with OAuth)
reuses it.

## Comments

### 2026-12-01T11:40:46Z · @agent

Implemented on the native Pi MCP path behind the experimental switch iprally-connect; route, qualification and the proposed public-origin callback in design.md, delivery and pilot steps in result.md. Remaining: a live sign-in with a licensed IPRally account (pilot user), and Jari's decision on the public-origin callback.

## Decisions

### 2026-12-01T18:50:12Z · @jari

(via conductor) Jari 1.12.2026: the public-origin callback is decided together for all remote MCP connections once the IPRally pilot shows whether pasting is a real obstacle (integrations-unification decision 8).
