---
created: 2026-12-02
updated: 2026-12-02
type: improvement
reporter: jari
status: done
priority: normal
preparation: ready
provenance: chat
lane: test-tooling
lane_seq: 1
closed: 2026-12-02
---

# test-focused.sh queues its own runs, so workers never write wait loops

## Description

Maintainer (2.12.2026): workers improvise waits for their own earlier test runs, and the improvised waits fail. One worker started the daemon package race run, then queued the browser suite behind it with `while pgrep -f "test-focused.sh --area go --go-package ./internal/daemon"; do sleep 15; done; ...`. `pgrep -f` matched the loop's own command line, so the wait never ended and the worker sat idle for 75 minutes until someone killed the loop. Waiting should be built into the tool, not written into instructions.

## Acceptance Criteria

- [x] `scripts/test-focused.sh` serializes its own invocations within one checkout (and the heavy areas across checkouts where they share a resource) by taking a lock: a second invocation waits for the first, prints that it is waiting and for which run, and then runs; no caller writes a wait loop.
- [x] A waiting invocation is bounded and says so (its own timeout or the caller's `timeout`), and a stale lock from a dead run never blocks (kernel `flock`, not a pid file).
- [x] `TESTING.md` says that runs queue by themselves and that callers should not poll for other runs.
- [x] A test proves two concurrent invocations run one after the other and that the waiting one reports it.
