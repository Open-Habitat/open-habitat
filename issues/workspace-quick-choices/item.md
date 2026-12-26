---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: testing
priority: normal
related: ['@first-conversation-hard-to-find']
preparation: ready
lane: new-shell
lane_seq: 10
---

# The server knows a person's usual workspaces and their own list of them

The new conversation page offers up to five workspaces as buttons and one of them as the default. The maintainer chose on 26.12.2026 that a person keeps them as a list of their own (@first-conversation-hard-to-find, `design-system/prototypes/rounds/2026-12-26-ensisilmays-5-pikavalinnat/NOTES.md`, direction 2). This is what the daemon has to know for it; the browser half is @new-conversation-plus.

## Next action

Implement, as its own landable part:

- Days of use per workspace over four weeks, from the times of its conversations, archived ones included, computed in the daemon so that every browser shows the same buttons. The notes give the rule for the most used.
- The person's own choice in the account preferences (`account-preferences`, `preferences.json`): one ordered list of one to five workspace ids, of which the first is the default, and which offers of a newly common workspace have been answered. No list saved means the most used ones. An id that is missing for now is kept.
- The workspaces that are hidden, in the trash or gone are left out of what is shown without losing the choice.

## Acceptance Criteria

- [x] Without a saved list the most used workspaces come back, the same for every browser of the account.
- [x] A saved list comes back in its order, use never changes it, and it survives a restart.
- [x] A hidden workspace drops out and returns to its place when shown again.
- [x] A workspace that has become common is offered once; the answer is remembered.
- [ ] An independent review, because this adds to a stored contract.
