---
created: 2026-12-25
updated: 2026-12-25
type: task
reporter: jari
status: open
priority: high
related: ['@server-browser-cloudflare-challenge', '@own-machine-access']
lane: unlaned
preparation: ready
provenance: chat
source_ref: chat:2026-12-22/users-meeting
---

# Research: route the server browser's traffic through the person's own computer

Some services refuse the server browser because its traffic comes from a cloud provider. A user at a pilot installation met a sign-in that no longer went through (users' meeting, 22.12.2026; the service was not named). @server-browser-cloudflare-challenge has the earlier investigation: one site showed its check in ordinary Chrome on the same server too, so the way Habitat starts the browser was not needed for the check to appear.

The maintainer's idea is a native client on the person's own computer, through which the server routes the browser's traffic. It becomes urgent if the browser is used a lot.

## Next action

A research report that settles, with a recommendation:

- Whether it helps: one refused site tried from the same server directly and through a home or office connection, by a person where a check has to be answered.
- What the smallest working way is. Compare a client of our own with what @own-machine-access already gives: a machine reached over Tailscale and SSH, through which Chrome could use a SOCKS tunnel without new software. Consider also a Tailscale exit node and an ordinary proxy.
- What it means for the person: the computer asleep or away, switching in the middle of a signed-in session, all traffic or only chosen sites, the phone-only person, and speed.
- What it means for safety: only that person's browser may use the connection, the agent's other traffic must not follow, the computer's local network must stay out of reach, and an organisation's rules on its computers.

It implements nothing.

## Acceptance Criteria

- [ ] The report names a recommended way, its cost, and what the maintainer has to decide.
