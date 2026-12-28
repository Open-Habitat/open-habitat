---
created: 2026-12-28
updated: 2026-12-28
type: bug
status: duplicate
priority: high
related: ['@schedule-continues-conversation']
closed: 2026-12-28
duplicate_of: '@pi-session-append-glues-after-torn-write'
---

# After a half-written entry, a conversation loses the next message too

## Description

When an append to a conversation's file stops half way, for example because the disk or the person's quota is full, the pinned Pi 1.11.0 rolls the entry back in memory but leaves the broken half line in the file. Its next append is written onto the same line. The reader then skips both, so the **next** message is lost as well when the conversation is opened again, although it was saved without an error.

Found while qualifying `schedule-continues-conversation` slice B (28.12.2026): the fault injection in `internal/daemon/pi-device-test/schedule-memory.test.mjs` shows it for a compaction entry followed by a `message` append. An idle Pi that is reopened before writing more recovers, because opening ends the broken line. The writer is the same for every conversation; whether an ordinary message meets it in practice has not been shown yet.

It also blocks turning on managed compaction for a continuing schedule (ADR 0057).

## Next action

Show it first for an ordinary conversation on a really full quota or disk, not only with an injected fault. Then the smallest change to the pinned writer: after a failed append, restore the file to the length it had before, or if that cannot be confirmed, refuse further appends until the file is reopened. Report upstream.

## Acceptance Criteria

- [ ] After a failed append, the next successful one is readable after a restart, for messages, tool results and compactions.
- [ ] A failed append is not reported as saved, and the person learns that the message was not stored.
- [ ] The file is never cut shorter than its last whole entry, also when the length cannot be restored.
