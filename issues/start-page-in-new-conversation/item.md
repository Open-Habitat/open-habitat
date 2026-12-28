---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: testing
priority: normal
provenance: conductor
source_ref: taskfleet:01mawyhzyakvjttdkz57xtm9zc/implementation:start-page-in-new-conversation
originating_run: 01mawyhzyakvjttdkz57xtm9zc
originating_run_kind: spinoff
---

# The whole start page above the new conversation's workspace name

## Description

Implements the chosen *Koko sivu* direction of @proto-start-page-in-new-conversation (round `2026-12-27-aloitussivu-1`, see its Decision and `result.md`).

The chosen workspace's `.agents/start-page.md` introduction and goals fill the empty area above the workspace name and buttons in a new conversation, scrolling by themselves. Changing the workspace changes the content without moving the message field or losing typed text. A goal's message comes to the field to be edited and is never sent. Text already typed is only added to when the person says so. The content steps aside behind a line when one begins to write and returns when the field is emptied. A workspace without a start page shows nothing in its place. The heading *Mitä haluat tehdä?* has more room between it and the button above it.

The content is one component that a folded line could also show later. A slow or failed start page read does not delay or block writing and sending. Ordinary feature, no experimental switch.

## Acceptance Criteria

- [x] The chosen workspace's introduction and goals fill the area above the workspace name and scroll by themselves at 1440, 1280, 900 px with the sidebar open and at 390 px, in light and dark.
- [x] Workspace change swaps the content immediately, discards a late reply, keeps the message field still and preserves typed text.
- [x] A goal fills an empty field for editing without sending; with existing text it offers to add the goal to the end and changes nothing until accepted.
- [x] The full page folds behind a line while the field has text and returns when it is emptied; a workspace without a start page shows nothing in its place.
- [x] A slow or failed read never blocks writing or sending, and a failed read can be retried.
- [x] Screenshots at 1440 and 390 px in both themes are inspected; keyboard and axe checks pass.
