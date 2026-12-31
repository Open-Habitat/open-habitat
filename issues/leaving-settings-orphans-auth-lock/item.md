---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: testing
priority: high
lane: unlaned
---

# Leaving a page can delay the next answer by 30 seconds

## Description

Opening *Settings › AI* and leaving it at once could make the next message wait up to 30 seconds with *Waiting for the agent*. The page's readers (`google-login`, `credentials`, `models`) start a short native helper, and each takes Pi's lock on `auth.json` even to read. The daemon killed the helper when the browser dropped its request. If it held the lock at that moment, the lock stayed behind and Pi waited until it was stale.

The same happens, more often, in a new conversation: the page starts a list-only Pi for the `/` list, and sending the first message or leaving ended it while Pi was starting. Pi's `models-store.json` lock could stay behind, observed directly in the lab.

Found by the lab suite before v0.6.0: two of eight runs of the workspace sign-in recovery case waited about 30 seconds instead of 0.9. The path is also in v0.5.0 and does not depend on that experiment.

## Acceptance Criteria

- [x] A dropped request does not end a helper that has started; the helper keeps its own time limit.
- [x] A test cancels each of the four reads while the lock is held and finds no lock afterwards.
