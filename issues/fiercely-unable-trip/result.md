# Result

The Workers panel now removes an ended, unmerged worker after Taskfleet confirms its retained work is gone, even if the rest of the inventory is incomplete. The row first shows its departure without Handle. A worker merely missing from a partial response stays visible. Failed worker history still follows the existing muted-row behavior.

The daemon regression covers both `done` and `cancelled`, plus missing and unverifiable retained-work observations. The browser regression exercises the action and attention transition in an open panel. Focused daemon, contract and web checks passed. All six tests in `spinoffs.spec.ts` passed three times with two browser workers. No live deployment was tested.

## Decisions for later review

- Use a compact list of verified removals rather than adding unmerged history rows. This preserves the existing panel behavior and does not compete with the limit for live workers and retained work.
- Treat a missing or unverifiable observation as incomplete instead of claiming the worker is gone. That can keep the incomplete-inventory hint visible until the probe succeeds, but avoids removing work that may still exist.
- Leave merged-and-cleaned workers to the separate unlaned follow-up `seriously-clean-girls`. A stale independently fetched wait observation could also reconstruct a row briefly; its practical impact was not verified.

Routine independent review and finding assessment covered the additive read-only contract and UI reconciliation; neither session handling nor authorization changed. The confirmed departure-feedback regression was fixed in this patch. Check and review logs are under `/var/tmp/agent-keep/fiercely-unable-trip/`.
