---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
priority: normal
preparation: ready
lane: offer-size-limit
---

# Configurable file offer size limit for video

_Source: chat_

## Description

A file offer is limited to 512 MiB. That is too small for video: one round of a team's wall videos can exceed it. The limit exists because an offer is a frozen copy that counts against the person's quota.

Direction (maintainer 17.12.2026, prototype first): the administrator can raise the limit with a site setting; the default stays 512 MiB. The natural place is the Säännöt page of ADR 0050. Offers stay frozen copies (no change to references into workspace files).

Next action: a prototype round showing how the administrator sets the limit, what the person and the agent see when the limit is reached (now and after raising it), and how the quota shows in the same context. Implementation after the maintainer chooses a direction.

## Acceptance Criteria

- [ ] Prototype round with directions and a recommendation; direction chosen.
- [ ] Implementation issue(s) scoped.
