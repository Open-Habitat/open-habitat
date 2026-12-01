---
created: 2026-12-01
updated: 2026-12-01
type: feature
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari 1.12.2026, conductor conversation
lane: unlaned
---

# Every Settings and server-settings action is also possible from the open-habitat CLI

## Problem

Jari (1.12.2026): everything a person can do in Settings, and everything an
administrator can do in the server settings, must also be doable from the
command line with `open-habitat` (the agent CLI for the person’s own
settings; an administrator path for server settings). Many settings already
have agent commands (code hosts, credentials, speech key, models, recap
settings, integration accounts, experimental features); others do not
(for example the web search key, some server settings).

Secrets stay write-only: a command can set or replace a key (`--secret-file -`)
but never print one back, and with secret isolation (`secret-egress-isolation`)
it writes into the person’s credential companion.

## Next

The source-backed [inventory and plan](inventory.md) covers personal and server
controls, partial CLI coverage, companion dependencies and six implementation
groups. [Result](result.md) records its checks and decisions.

Start with personal preferences and fixed native resources (G1), the personal
search key (G2), and the missing integration operations (G3). Before server
parity or session/device-local operations (G4–G6), settle decision D: how an
ordinary administrator’s CLI receives revocable gateway authorization without
root access, and how a command targets one browser’s local state. Existing root
admin commands are not non-root parity. The inventory recommends a route but
does not approve a new authorization boundary. Keep this issue open for the
implementation.
