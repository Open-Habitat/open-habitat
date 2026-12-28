---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: testing
priority: high
related: ['@memory-pressure-visible']
preparation: pending
---

# Heavy work ends alone and says why

## Description

One conversation can start a large tree of processes: a build, a browser suite, several workers. A person's own memory limit, where the operator has set one, does not separate that tree from their other conversations, from the daemon, or say why something died. The daemon's unit has `OOMPolicy=continue`, which keeps the daemon from being stopped with a killed child, but does not keep the daemon from being the one chosen.

Two conversations of one person can also start more than the server can carry without knowing of each other.

## Next action

An architecture decision: a supported, optional way to start heavy work in a group of its own below the person's delegated user manager, with a limit, and a question an agent can ask before it starts (start, wait, make it smaller, not known) that is a reservation and not only a reading. The same reservation must serve work started by Taskfleet (its own issue). Installations without delegation say that the separation is missing.

## Acceptance Criteria

- [ ] On a test server, a job that asks for too much ends alone with its children, with an error that names the limit; another conversation, another person and a new sign-in work all the while.
- [ ] The reason is told only from a confirmed event; stopped by the person, timed out, limit and unknown are kept apart.
- [ ] Two agents asking at the same moment cannot both get the last room.
- [ ] Permissions, `NoNewPrivileges`, private temporary directories, cancellation and the terminal work as today for work moved into a group. Detached work does not slip past.
- [ ] `docs/operations.md` tells an operator how to size the limits for a server with several people.
