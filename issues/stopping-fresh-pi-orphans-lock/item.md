---
created: 2026-12-31
updated: 2026-12-31
type: bug
status: open
priority: normal
related: ['@leaving-settings-orphans-auth-lock']
lane: unlaned
preparation: ready
---

# Stopping a Pi that has just started can delay the next one by 30 seconds

## Description

A Pi that is stopped within about a second of its start can leave `models-store.json.lock` in the agent directory. The next Pi waits until the lock is stale, up to 30 seconds. Pi creates the lock directory asynchronously and registers it for removal at exit only afterwards, so an exit in between leaves it.

Observed with real pinned Pi: `TestScheduleScopeInertOnOrdinaryNativeConversation` closes a Pi right after an instant reply. Watching the lock showed that the closed process had created it and the following one was waiting. Its clock stands still, so there the wait never ended: about 7 of 10 runs failed at a machine load of 10 to 14, with and without `leaving-settings-orphans-auth-lock`. The test now removes the lock between its processes.

`leaving-settings-orphans-auth-lock` removed the ordinary cause, helpers ended by a page. What remains is a conversation's own Pi stopped, archived or restarted just after it started, and any helper that runs out of time.

## Acceptance Criteria

- [ ] A Pi stopped at any moment of its start does not delay the next one. Compare a repair in the Pi patch (register before creating, or an owner that can be checked for life) with one in the daemon (start only after the previous process is reaped, then remove a lock whose owner is known to be gone).
- [ ] A test stops a real Pi at varied moments of its start and measures the next start.
