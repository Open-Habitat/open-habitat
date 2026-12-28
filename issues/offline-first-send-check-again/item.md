---
created: 2026-12-27
updated: 2026-12-28
type: bug
reporter: agent
status: in-progress
priority: normal
---

# A first message sent offline is stuck after the check

## Description

Seen twice in two on the release candidate, in two workspaces: choose a model other than the default, go offline, send the first message of a new conversation, reconnect, and press *Check whether it started*. The browser goes to the workspace. Coming back with the workspace's *New conversation*, the same text stands as *Waiting for the agent*, the field is empty and Send is off, although the server never received a request to create the conversation. Only a reload brings the text back to the field, and then the chosen model has changed to the default. Chosen again, the message goes through once. No text is lost for good and nothing was sent with the wrong model.

## Next action

When the check finds that nothing was started, give the text back to the field with its attachments, workspace, model and level, on the spot and without a reload. An uncertain create must still never be sent again by itself.

## Acceptance Criteria

- [x] After a check that finds nothing, the message can be edited and sent at once, with the model and level it had.
- [x] Coming back to the draft by another way, or after a reload, shows the same.
- [x] *Waiting for the agent* is shown only for a message the server has.
