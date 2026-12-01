---
created: 2026-12-01
updated: 2026-12-01
type: bug
reporter: jari
status: open
priority: normal
provenance: conductor
provenance_detail: Jari's report 1.12.2026
lane: unlaned
---

# Conversation view flashes connection, state and history notices

## Problem

Jari (1.12.2026), on both a pilot installation (v0.1.9) and the operator's
own installation (v0.1.10): the conversation view keeps flashing different
notices that come and go: "Tarkista keskustelun tila" (check the
conversation state), "Yhteys katkesi" (connection lost) and "Historiaa ei
saada" (history not available), many different ones, repeatedly.

Evidence so far (operator installation, daemon log, last 30 min): every
snapshot request returned 200 (about 10 % client_canceled), no daemon errors;
`browser_agent` opened/closed pairs about every 6 seconds (1 632 in 3 hours,
reason connected / agent_left). The gateway log was not readable from the
conversation that collected this.

## Decisions

### 2026-12-01T12:36:46Z · @jari

(via conductor) Jari 1.12.2026: the trigger was a flaky Wi-Fi on his side, not the servers. The product problem: one network outage shows 3-4 different notices at once about the same thing, flashing as the connection comes and goes.
