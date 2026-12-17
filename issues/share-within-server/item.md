---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
priority: normal
preparation: pending
lane: share-within-server
---

# Share a view or files with named people on the same server

_Source: chat_

## Description

Today a view or a file offer is either visible only to its owner, or public to anyone who has the link. Many teams keep public links switched off on their server, and then there is nothing in between: a person cannot show a view or a set of files to a colleague or a manager on the same server, for example to get it approved.

## Idea

A third sharing level between owner-only and public:

- shared with **named people on the same server**, or with **everyone signed in to the server**;
- **read-only** for the recipients;
- the recipient sees exactly what was shared at that moment, the same frozen copy that publishing promises, and a later change by the owner or their agent needs a new share;
- listed for administrators alongside public links, and allowed or disallowed by a site setting like public links are;
- people are chosen and identified the same way as when inviting participants to a shared conversation, which already settles naming and membership on the server.

Open design questions: where a recipient finds what was shared with them (sidebar, notification, a conversation), whether a recipient can respond (approve, comment) or only view, how the owner sees and withdraws shares, what happens when a recipient is withdrawn or removed, and how this sits next to shared conversations.

## Plan

Design and prototype first; implementation only after a direction is chosen.

## Acceptance Criteria

- [ ] Design note and prototype round with directions and a recommendation.
- [ ] Direction chosen.
- [ ] Implementation issue(s) scoped from the chosen direction.
