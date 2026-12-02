---
created: 2026-12-02
updated: 2026-12-02
type: bug
reporter: jari
status: fixed
priority: normal
preparation: ready
provenance: chat
lane: file-browser-scroll
lane_seq: 1
closed: 2026-12-02
---

# Opening and closing the file browser jumps the conversation to the bottom

## Description

Jari (2.12.2026, on a pilot installation with v0.1.11): opening the file browser and closing it again makes the conversation jump back to the bottom; the reading position the person had scrolled to is lost.

## Acceptance Criteria

- [x] Opening and closing the file browser (and the other side panels that share its layout) keeps the conversation's scroll position, also when the person had scrolled up from the bottom.
- [x] A conversation that was following the bottom keeps following it.
- [x] A browser spec covers both, desktop and phone.
