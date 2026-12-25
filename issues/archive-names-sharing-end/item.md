---
created: 2026-12-25
updated: 2026-12-25
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@conversation-owns-what-runs']
lane: unlaned
preparation: ready
provenance: conductor
---

# Archiving a shared conversation says that sharing ends

ADR 0052, slice 3. Archiving a conversation that has participants ends their access, and restoring does not bring them back. The person is told of that only partly or not at all before it happens. The confirmation that names running processes and workers should name it too.

## Next action

- Archiving a conversation with participants asks once and says that sharing ends, with who is affected in the words the product already uses. If a process or worker also stops, it is the same single confirmation, not a second one.
- The daemon decides whether to ask, from the same list as for processes and workers; an agreement covers what the person saw. A participant added after the list was shown is asked about again.
- Pending invitations are covered if archiving ends them.
- The notice after the archive says that sharing ended and that restoring does not bring the participants back.
- The command-line archive follows the same rule as for processes.
- A conversation without participants archives as before.

## Acceptance Criteria

- [ ] One confirmation names everything that ends, on a computer and on a phone.
- [ ] Cancel leaves the conversation and its participants untouched.
- [ ] The notice is true after the archive and after Restore.
