---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: agent
status: open
priority: low
---

# The last reply still moves a little on a phone when Changes rows come late

## Description

After `late-changes-move-reload-tail`, a trial on an installed server at 390 px width still saw the last reply move 15 px up when real Changes reads were held back about three seconds and the reader stood at the end. Seen twice in two. The view stays at the end and the text readable. At desktop width, and in the middle of the conversation on both widths, nothing moves. The synthetic case at 390 px does not show it.

## Acceptance Criteria

- [ ] A case that reproduces the movement at 390 px with several turns and an offer in the last one.
- [ ] The last reply stays in place there too.
