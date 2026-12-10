---
created: 2026-12-10
updated: 2026-12-10
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/wake-quiet
lane: unlaned
preparation: ready
closed: 2026-12-10
commits:
- hash: 56ff47362
  summary: Put wake-only replies in Quiet
---

# A conversation that only waits for a wake goes to Hiljaiset

## Description

Maintainer 10.12.2026: when the agent's turn ends and the only thing left is a pending wake (no live workers, processes or waits that Habitat sees running, no question or result for the person), the conversation belongs in Hiljaiset. Sinun vuorosi is the wrong place for it, and Käynnissä is too: nothing is happening until the wake. Running workers, processes and waits keep it in Käynnissä as now. When the wake fires and the agent replies, the reply raises the conversation as usual.

Related: `wake-defaults-to-running` and `section-running-accepted-not-shown` (on main, unreleased) made a pending wake keep the conversation in Käynnissä; this replaces that part of the rule. The agent's explicit `section update` and the person's Nosta / Ei nyt still win.
