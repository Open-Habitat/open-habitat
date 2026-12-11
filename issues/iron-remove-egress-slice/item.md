---
created: 2026-12-11
updated: 2026-12-11
type: task
reporter: jari
status: done
priority: normal
lane: secret-egress
lane_seq: 7
preparation: ready
closed: 2026-12-11
closed_by: conductor
---

# Remove the hostile-agent egress slice that ADR 0044 replaces

ADR 0044 replaces ADR 0042 with one upstream iron-proxy and proxy tokens. Remove what was built for the hostile-agent model, so the tree carries only what ADR 0044 keeps.

## Done criteria
- Gone: the companion's key holding and iron supervision; the three iron patches (`runtime/iron-proxy/patches/`; the pin and pinned build stay and produce the unpatched upstream binary that @iron-web-search-token ships); the per-person loopback front (`internal/egressfront`) and its launch environment; the Microsoft move to the companion (sign-in, cutover, held-call approval, trusted CLI transactions and confirmation codes, Settings move flow, `microsoft-protected` switch, operator docs and units for the Microsoft use socket); the `web-search-protected` switch and its gateway/CLI path. The web search key's Settings entry stays, working as it did before the protected path.
- Stays: the companion code Signal and WhatsApp use (ADR 0043), until that separate decision. Ordinary Microsoft connections work exactly as before the slice.
- Existing installations: an upgrade leaves no orphaned units, sockets, state directories or experimental switch values from the removed parts; `host check` stays green. Anyone who turned on an experimental switch gets the old behaviour back.
- ADR 0042 removed from `docs/decisions/` (git keeps it) and the index updated; CHANGELOG says what experimental features went away.
- Full gate green.

## Resolution

### 2026-12-11T09:59:55Z · @conductor

Landed 2233f15e2; installed on the test installation as pilot.1063 after an operator-side preflight fix.
