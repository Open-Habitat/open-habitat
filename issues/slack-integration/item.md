---
created: 2026-12-11
updated: 2026-12-11
type: feature
reporter: jari
status: untriaged
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/slack
preparation: pending
---

# Slack integration: the agent reads and posts in the person's Slack

## Description

A customer installation asked for a Slack integration. The organisation works in Slack the way others work in Teams, and its people expect their agent to reach it.

The most likely meaning, by analogy with `m365-teams-messages`: the agent can read the person's Slack channels and direct messages and, when the person asks in a conversation, post as them. Slack's user-token OAuth app would be the route, connected from Settings like the other integrations.

Open before scheduling:
- Read and post from the agent (above), or talk to the Habitat agent from inside Slack, or both.
- Whether the workspace allows a third-party Slack app, and who installs it (workspace admin approval).
- Where the user token is kept, which follows the credential-isolation decision that is open at the moment.
