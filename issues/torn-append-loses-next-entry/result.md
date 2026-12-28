# Result: duplicate of @pi-session-append-glues-after-torn-write

The original schedule probe ran without Habitat's process companion. Bare
Pi 1.11.0 still leaves an incomplete entry on disk after a short write;
Habitat already guards the writer. No production code or runtime pin changed.

- A native Pi RPC conversation loaded the production companion and used a
  loopback model. On a private 1 MiB tmpfs, the kernel cut short a user
  message, an assistant reply and a tool result (6,953–7,795 bytes written
  before `ENOSPC`). Pi reported a failed turn, even though RPC had already
  acknowledged starting it. The failed entry was absent, the old bytes
  were unchanged and the next prompt and reply survived reopening without
  restarting the writer first. All three checks failed without the companion.
- Direct and automatic compaction were tested with both zero-byte and
  partial append failures. The old checkpoint remained authoritative and
  the same writer's next save survived reopening. In the automatic case,
  that save included the in-flight turn's reply. The previous guard tests
  also passed, including refusal to write over unproven bytes and shutdown.
- 22 focused native cases passed. The schedule suite passed four concurrent
  copies sharing one CPU, with up to 200 ms reply jitter (44 cases). The web
  fast suite passed all 3,170 cases. No browser or installed-host run.

The torn-save gate in ADR 0057 and the schedule issue is satisfied for the
ordinary guarded launch. Managed compaction still needs to check whether the
next request fits after a failed or cancelled cut, and real Claude transport
qualification is still outstanding.

## Changelog

None: coverage and documentation for an existing fix.
