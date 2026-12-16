---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: testing
priority: normal
lane: file-open-scroll
preparation: ready
---

# Opening and closing a file moves the conversation's scroll position

_Source: chat_

## Description

Maintainer's observation (16.12.2026, desktop, v0.1.20 pilot): opening a file and then closing it moves the conversation to a different scroll position. After closing the file, the person is no longer where they were reading.

A screen recording exists (private; the investigating run holds its findings).

Expected: opening a file (from a file link in a reply or the editor panel) and closing it again leaves the conversation where it was. The same message stays at the same place on the screen. If the person was following the latest reply, they still are.

Related: `new-since-away` (opening position and divider), `conversation-switch-visible-flash`, and the panel-per-conversation work.
