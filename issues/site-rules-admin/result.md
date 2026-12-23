# Result: administrator rule operations

The existing gateway-to-broker socket carries a fixed rule list operation and one typed set/reset. The browser only supplies a revision, scope, rule ID and (for set) value. The gateway checks current session, administrator role, origin and CSRF; the broker validates again with the same operation lock as apply. The private record supplies attribution to administrators only. `open-habitat admin rules list --json` is read-only and requires root.

## Test-server trial

1. With the candidate installed, run the usual approved `host plan`/`host apply` if the site has never published the current rule catalog. Compare the CLI list with the four enforced rows and with operator declarations. No new site configuration, systemd unit or socket is required.
2. In two administrator tabs, preview a change in one, save another in the second, then try the first. It must reload rather than overwrite. Reset from the updated page and check a fresh CLI list.
3. Try an explicitly declared rule (including one set to the default). Then remove the declaration with an approved apply and check that the earlier browser choice returns. Restart the gateway/broker and check the same revision and sources. Keep public-link and file-offer trials to synthetic content.

## Decisions for later review

- Return unknown impact instead of deriving counts from homes. A preview is an observation, not a held lock or authorization token; the broker compares the same revision on save.
- Use the existing root publisher rather than writing from the gateway. Retain the old configuration path for a site that has never published a snapshot; present invalid snapshots fail closed. No rule IDs without a production consumer are accepted.
- Keep existing operator-only public-link semantics; a browser limit can additionally pause already-published links at the shorter lifetime. New publications remember their start; old ones use the address creation time as a conservative bound for browser limits.

## Evidence

Focused resolver, broker and gateway checks exercised typed validation, denial, stale revisions, and unsafe publication. A real test-server trial has not been run.
