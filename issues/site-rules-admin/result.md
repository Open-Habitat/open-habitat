# Result: administrator rule operations

The existing gateway-to-broker socket carries a fixed rule list operation and one typed set/reset. The browser only supplies a revision, scope, rule ID and (for set) value. The gateway checks current session, administrator role, origin and CSRF; the broker validates again with the same operation lock as apply. The private record supplies attribution to administrators only. `open-habitat admin rules list --json` is read-only and requires root.

## Test-server trial

1. With the candidate installed, run the usual approved `host plan`/`host apply` if the site has never published the current rule catalog. Compare the CLI list with the four enforced rows and with operator declarations. No installer declaration, unit, socket or permissions changes are required. Apply (or the next rule publication on a site with a valid snapshot) creates `/opt/open-habitat/site-rules-required` automatically.
2. In two administrator tabs, preview a change in one, save another in the second, then try the first. It must reload rather than overwrite. Reset from the updated page and check a fresh CLI list.
3. Try an explicitly declared rule (including one set to the default). Then remove the declaration with an approved apply and check that the earlier browser choice returns. Restart the gateway/broker and check the same revision and sources. Keep public-link and file-offer trials to synthetic content.

## Decisions for later review

- Return unknown impact instead of deriving counts from homes. A preview is an observation, not a held lock or authorization token; the broker compares the same revision on save.
- Use the existing root publisher rather than writing from the gateway. Retain old configuration only if both the snapshot and the publisher's awareness marker are absent. An alternative was to infer initialization from a prior read; it would fail after restart. The marker contains no rules or attribution. No rule IDs without a production consumer are accepted.
- The parent chose to keep existing operator-only public-link semantics rather than shorten earlier publications for both sources. A browser maximum can additionally pause existing links. Publication and renewal remember the current term's start; older publications use address creation as a conservative bound. A policy change never extends the stored term.

## Evidence

Race-enabled Go checks cover gateway refusals and stale preview, resolver validation, operator apply between preview and save, failed publication and recovery, reset, declaration lock/unlock, and a fresh store read. They also cover missing initialized facts, public-link expiry and reopening the address store after making a link private. Contract generation and validation passed. The linux-amd64 test package passed `scripts/verify-release.sh`.

GPT-6 Astra and independent verifier Claude Fable 5.2 reviewed the diff. The assessment led to the fail-closed marker, effective expiry in owner replies, atomic clearing and renewal of publication terms, and audit outcome repair. The declared-link behavior was resolved by the parent and recorded in ADR 0050. No review finding remains to file. The model corpus was not pushed as part of this product-only run.

A real test-server trial has not been run.
