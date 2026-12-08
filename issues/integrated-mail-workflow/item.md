---
created: 2026-12-07
updated: 2026-12-08
type: feature
status: open
priority: normal
provenance: maintainer
---

# Design an integrated email triage and reply-drafting workflow

## Description

Explore first-class email views in Open Habitat. The initial idea is a panel opening on the **right** with a list of unprocessed emails, and a task-like workflow: a message is in the inbox, archived, or has a reply being drafted. These are starting points for the interview, not a finalized state model.

Reply drafting is central. Use [Draftmux](https://github.com/raine/draftmux) as a reference for editing and refining a draft with an agent alongside a live preview. Ask which parts of that experience matter for email before selecting a design.

## Next action

Run a dedicated discovery session with the maintainer. The agent starts by interviewing the maintainer about their idea, using a concrete email example to understand how triage, archiving, drafting and returning to unfinished work should feel. Record the agreed workflow before proposing a prototype or starting implementation. No implementation or autonomous research round now.

## Decisions

### 2026-12-08T06:41:44Z · @maintainer

Discovery session, first answers from the maintainer.

Vision: all email can be handled inside Open Habitat without switching to a mail client.

Baseline capabilities:
- a list of received messages per mailbox (one inbox per account);
- an AI-drafted reply that the person can have rewritten or edit by hand, and then send from Habitat;
- the agent is kept informed throughout: it knows what the person is looking at and doing in the mail view.

Reference: HEY (37signals). Concepts worth mapping: Imbox vs. Feed vs. Paper Trail (separating mail from people from newsletters and receipts), the Screener (here the agent's own classification can play that role), Reply Later and Set Aside piles, and Focus & Reply (answer the Reply Later pile one message after another), which fits a queue of agent-prepared drafts.

The maintainer wants a general-level prototype of this direction; the layout question (where the agent conversation sits relative to the mail view) is the next open point.
