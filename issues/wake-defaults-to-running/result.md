# Implementation result

A pending wake of the agent's own now holds a settled reply in **Käynnissä**, like a verified live wait: by default, and by an explicit `running` choice. The agent's explicit `yours` or `quiet` and the person's Nosta / Ei nyt still win. When the wake fires, is cancelled or moved out of the list, today's default applies.

The hold is derived in the rail from the snapshot's pending `wakes` (no new daemon state, no new section store), and needs no live Pi: Habitat restarts the Pi at the wake, so the hold survives an idle stop or a daemon restart. The guide, the agent skill and the command help say so in the same words.

## Decisions for later review

- **Where the hold lives:** in the browser projection from `wakes`, not in `reply_wait`. An independent review showed that `reply_wait` only exists while the Pi lives, so a daemon-side wake hold would end at the idle stop about ten minutes after the turn. Alternative: exempt Pis with a pending wake from the idle stop; rejected, it pins a live slot for hours.
- **Prose questions:** as with verified waits, an agent that asks in plain prose and forgets `yours` hides the question until the wake. The skill and guide now say a turn that asks or reports sets `yours`; nothing at runtime catches it.
- **`quiet` with a wake:** no longer the instruction for a wake-only turn; it stays for when the person asks.

## Checks and review

Daemon, CLI, contracts, web unit and the touched browser specs (`agent-section`, `scheduled-wake`, `next-waiting-row`, including a new journey for default / explicit running / explicit yours / Ei nyt with a wake) were run; the daemon package run is reported in the final report. Independent `/llm-review` (Claude Opus 5.5; the other provider's model was unavailable on this host): it found the idle-stop gap and a missing Nosta action, both fixed.
