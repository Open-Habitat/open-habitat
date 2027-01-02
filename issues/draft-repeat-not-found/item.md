---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
preparation: ready
---

# Repeating a saved draft's request says the draft is gone

On a real IMAP mailbox (v0.8.0), `open-habitat agent mail draft` saves the draft correctly and once. Repeating the same call with the same key, which is what the agent is told to do after a lost reply, answers `draft_no_longer_found` although the unchanged draft is in Drafts. Nothing is written twice, but the agent tells the person that the draft was sent, edited or deleted, or makes a second one with a new key.

Cause, confirmed read-only against the server: the repeat looks for the draft with `himalaya imap search --text=<Message-ID>`, and this server's `TEXT` search finds nothing for the Message-ID, in full or in part. Its full-text index evidently leaves that header out. The bundled himalaya's `imap search` has no option for a header. The existing test's server answers the search by plain substring, so it passes.

Expected: a repeat finds the saved draft on servers whose `TEXT` search does not cover Message-ID, and still checks the exact header before answering. When the lookup cannot decide, it says so (`draft_outcome_unknown`) and does not claim that the draft is gone.
