---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: open
priority: normal
preparation: ready
lane: unlaned
---

# Shift+Space at the end of a conversation is pulled back down

## Description

At the very end of a conversation Shift+Space scrolled up, and the view then went back to the end. The reading position took every Space for a move downwards, so the reader's own move was not noticed and following pulled the view back. Found by a browser case that failed five times in sixteen on a slower machine, 2027-01-02.

## Acceptance Criteria

- [x] Shift+Space at the end moves up and stays, also when the content grows during the move.
- [x] Space at the end goes on following.
