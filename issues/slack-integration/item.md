---
created: 2026-12-11
updated: 2026-12-15
type: feature
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/slack
preparation: ready
lane: slack
---

# Slack integration: the agent reads the person's Slack and posts in their name

## Description

A customer installation asked for a Slack integration. The organisation works in Slack the way others work in Teams, and its people expect their agent to reach it.

The most likely meaning, by analogy with `m365-teams-messages`: the agent can read the person's Slack channels and direct messages and, when the person asks in a conversation, post as them. Slack's user-token OAuth app would be the route, connected from Settings like the other integrations.

Open before scheduling:
- Read and post from the agent (above), or talk to the Habitat agent from inside Slack, or both.
- Whether the workspace allows a third-party Slack app, and who installs it (workspace admin approval).
- Where the user token is kept, which follows the credential-isolation decision that is open at the moment.

## Decisions

### 2026-12-11T09:14:51Z · @jari

11.12.: the agent reads the person's Slack (channels, DMs) and posts in their name when asked in a conversation, like m365-teams-messages. Not talking to the Habitat agent from inside Slack. Next action: investigation (Slack app type and scopes, workspace admin approval, token storage, tool surface by analogy with Teams), result in the issue; implementation needs its own agreement.

### 2026-12-12T09:12:01Z · @jari

(via conductor) 12.12.2026 triage: accepted for implementation; the first part (spike on the lab workspace) starts once the maintainer has changed the Slack workspace settings, so preparation stays pending until then.

### 2026-12-15T08:20:41Z · @maintainer

Start implementation now without waiting for the remaining live MCP spike. Use the verified Web API route where needed. First deliver operator configuration and connection/grant handling, then the read tools, guarded posting and settings experience. No real workspace changes or live posts.

## Investigation

Result, recommendation, sources and a proposed cut into issues: [result.md](result.md).
