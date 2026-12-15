---
created: 2026-12-15
updated: 2026-12-15
type: feature
status: open
priority: high
provenance: chat
lane: m365-shared-mail
preparation: ready
---

# Read folders and messages in an explicitly named shared Microsoft mailbox

## Description

A person who can already open a shared mailbox in Outlook wants an agent to check correspondence in its folders. The current Microsoft connection only offers personal mail access. Implement optional delegated Mail.Read.Shared and read-only MCP tools. The person must not need to grant shared write or send access.

## Acceptance Criteria

- [ ] With the delegated grant and mailbox access, the agent can list folders (including subfolders), find messages in a folder and read a selected message from an explicitly named shared mailbox.
- [ ] Without permission or mailbox access, explain what is missing without falling back to personal mail. Existing connections and personal tools keep working.
- [ ] Shared reads respect the connection's restrictions and do not mark mail read, modify, draft or send. Verify granted and denied cases against synthetic services and document setup and reconnect steps.
