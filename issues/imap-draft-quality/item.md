---
created: 2027-01-01
updated: 2027-01-01
type: bug
reporter: jari
status: testing
priority: normal
related: ['@integrations-unification']
provenance: agent
source_ref: connections-migration-20270101/imap-draft-quality
lane: unlaned
preparation: ready
---

# An agent's mail drafts are like a mail program's, and not doubled

## Description

Drafts that an agent saves through an IMAP connection differ from what a mail program makes. Found by running the connection's mail tool against real mailboxes (0.6.0, himalaya 2.2.1, 2027-01-01):

1. **The same draft twice makes two drafts.** An agent that tries again after a lost reply leaves a duplicate. A draft needs a key that finds the one already saved. This matters most.
2. **No sender name.** `From` holds the address only: connecting does not ask for a name and the account's configuration has no `display-name`, which the tool supports. This matters next.
3. The draft lacks the `\Draft` flag and has only `\Seen`.
4. A reply's quotation has no line that says who wrote it and when. Thread headers and the quoted text are right.
5. `Message-ID` carries the server's host name. The sender's domain would be better, and does not tell a recipient about the server.

Working as it should: listing, reading without marking as read, non-ASCII headers, moving to a folder.

To settle: which of these belong to the tool's own configuration, which to its upstream project, and which to a small Habitat command over it.

## Acceptance Criteria

- [ ] Saving the same draft again with its key returns the first one.
- [ ] A draft opens in an ordinary mail program as a draft, from the right account and with the person's name.
- [ ] A message sent by an agent does not name the server.
