# Result

Row motion, agent-to-agent messages, scheduled runs and Palaa tähän are
ordinary features. Their catalog entries, Settings cards and search rows, and
all web and daemon switch checks are gone; saved choices are still read as
retired (unknown ids are ignored). The administrator's site switch for
scheduled runs stays. No authority boundary, session or dependency changed.

## Decisions for later review

- Daemon refusal `feature_disabled` is removed from the schedule contract
  (enum, CLI message, agent guidance, web text); only `site_disabled` remains.
  Alternative: keep the code unused. Removed because nothing can return it.
- Turn snapshots and the Pi rewind extension now record every turn for every
  person (previously only when Palaa tähän was on). Alternative: a separate
  switch; rejected as the earlier decision was that snapshots have none.
- The browser specs for the "switch off" cases (agent messages as plain
  letters, schedules refused with the switch off, rail motion "off" mode) were
  removed because the state cannot exist; the site-disabled refusal is covered
  by the Go schedule tests.
- The UI reference under `internal/daemon/ui-skill/references` was
  regenerated with the generator; it also refreshed a few files that had
  drifted from their sources.

## Evidence

Go ./internal/daemon and ./internal/cli, contracts, web (biome, tsc, vitest),
pi-device rewind tests, browser specs settings-experimental, agent-messages,
scheduled-runs, rewind-conversation, turn-snapshots, context-ring,
scheduled-wake, lab-rail-state-motion, lab-adaptive-rail all pass. Logs:
/var/tmp/agent-keep/graduate-four/.
