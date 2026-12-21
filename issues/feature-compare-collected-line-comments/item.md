---
created: 2026-12-16
updated: 2026-12-21
type: feature
reporter: jari
status: open
priority: normal

lane: line-comments-proto
preparation: ready
---

# Collect line comments into one request to the agent

_Source: chat_

## Description

All four agent workspaces in a feature comparison (December 2026) let the person mark several places in a change, such as diff lines or text, and send them to the agent as one message. That way the person does not have to describe the locations in prose. Open Habitat already shows a turn's changes and can open a line in the editor, but it has no way to collect line comments into one request. Three of the four can also point at a place on a web page.

This is discussion material from the comparison, not an agreed feature. The next action is a design discussion with the maintainer. Questions to settle: what a comment attaches to (a diff line, a file line, a text span, a page element); whether it stays valid when the agent keeps editing; and how the collected request is shown and sent.

## Decisions

### 2026-12-21T20:38:52Z · @jari

Jari 21.12.2026: prototype this. Round 1 scoped to the lines of a visible change (the turn's changes view).
