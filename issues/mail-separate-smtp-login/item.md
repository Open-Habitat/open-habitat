---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: testing
priority: normal
related: ['@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/mail-separate-smtp-login
lane: unlaned
preparation: ready
---

# A mailbox can send with a different login than it reads with

## Description

An IMAP mail connection takes one user name and password and uses them for both reading and sending. Somebody whose mail is sent through another service with its own login can therefore read mail but not send it. In the maintainer's use this is eight of nine mailboxes (0.6.0, 2027-01-01); they are connected without SMTP.

Connecting, in Settings and with `integration-account create`, should accept a separate user name and password for sending, and leave them out by default. Both logins are checked when connecting, and an error says which one failed.

## Acceptance Criteria

- [ ] A mailbox with different logins for IMAP and SMTP is connected, reads and sends.
- [ ] An existing connection can be given a sending login without reconnecting its mailbox.
- [ ] The second password is stored and removed exactly as the first one is.
