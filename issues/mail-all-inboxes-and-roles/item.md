---
created: 2027-01-01
updated: 2027-01-01
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/mail-all-inboxes-and-roles
lane: unlaned
preparation: ready
---

# One call reads all inboxes, and folders are known by role

## Description

To say what is new in a person's mail, an agent runs one command for each mailbox with its own configuration file. Nine mailboxes took nine commands and 7.5 seconds one after another (0.6.0, 2027-01-01). In each of them only the Inbox is recognised by its role; *Drafts*, *Sent Items*, *Archive* and *Trash* are left for the agent to guess from their names, which differ by service and language.

One read should give the newest messages of every connected mailbox, say which mailbox could not be read and why, and folders should carry the roles that the server reports (RFC 6154), with a stored choice where it reports none.

## Acceptance Criteria

- [ ] One call lists the inboxes of all connected mailboxes, and one failing mailbox does not hide the others.
- [ ] Archiving, trashing and saving a draft find the right folder without guessing its name.
