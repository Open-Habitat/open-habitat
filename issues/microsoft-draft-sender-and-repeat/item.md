---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: normal
related: ['@imap-draft-quality', '@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/microsoft-draft-sender-and-repeat
lane: unlaned
preparation: ready
---

# A Microsoft mail draft has no sender and doubles on a retry

## Description

Found by running the Microsoft mail connection's tools against a real mailbox (0.6.0, 2027-01-01):

1. **A new draft has no sender.** `create-draft-email` makes a message whose headers begin at `To`. A mail program such as Thunderbird opens it under its default account, so the message can leave from the wrong address. Set `from` to the mailbox's own address, also for a shared mailbox. A reply draft has the right sender.
2. **The same draft twice makes two drafts.** An agent that tries again after a lost reply leaves a duplicate. It needs a key that finds the draft already saved. `imap-draft-quality` needs the same for IMAP; the agent should meet one way of doing it.

Working as it should: listing, recurring events and local time in the calendar, a reply's thread and quotation, moving to the bin.

## Acceptance Criteria

- [ ] A new draft opened in another mail program is sent from the connected mailbox's address.
- [ ] Saving the same draft again with its key returns the first one.
