---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: high
provenance: other
source_ref: taskfleet:01mam71ay8ytz0t76zhe659sha/daemon-restart-lockout
originating_run: 01mam71ay8ytz0t76zhe659sha
originating_run_kind: spinoff
preparation: ready
---

# Restarting one person's daemon while agents work can lock them out

## Description

`systemctl restart open-habitat-daemon@<user>.service`, which the operator
guide recommends after a library or CA update, can leave that person's daemon
down while their agents are at work. Every start ends with `activation_failed`
("invalid daemon socket activation"), systemd reaches its start limit, the
person's three listener sockets fail with it, and the browser gets 503 until an
administrator starts the socket again. An idle daemon restarts normally.

## Cause (reproduced with systemd as PID 1)

All three descriptors arrive, correctly named, on every failing start. The
daemon refuses its own `daemon.sock` while proving that the pathname reaches
the supplied descriptor (`checkListener` in `internal/transport`):

1. A stop takes five seconds when a browser window holds an event stream open. The daemon has
   closed its copy of the listeners, but systemd keeps them open, so requests
   from open browser windows queue in the kernel. The probe refuses when more
   than 64 are queued ahead of it.
2. The refusing daemon exits with its probe connection still in the queue. The
   next start recognises a probe only by the person's UID, takes the dead one
   for its own, reads the wrong challenge and refuses, leaving another dead
   probe behind. So one refusal repeats until the start limit, even after
   traffic has ended.

Starting the socket repairs it because `RemoveOnStop` sockets come back with
an empty queue. An upgrade stops service and sockets together, so it never
meets an old queue.

The agent and guest listeners have the same limit of 64, without the repeat.

## Done when

- A planned restart, a crash and a hard kill with a slow stop and a full queue
  end with a serving daemon and no administrator action.
- The daemon still refuses a replaced path, a wrong descriptor, name, owner or
  mode.
- A test fails on the old behaviour, at the probe and under the shipped units.
