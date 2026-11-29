# Research result

Delivered `research.md`: Finnish summary, source-grounded current behaviour,
credential locations and same-UID limits, two designs, Microsoft's consent
alternatives, recommendation and maintainer questions. No product code changed.
The issue remains open with `preparation: pending` for the next decision.

## Evidence and checks

Source inspected at `20cffcf22`; the deliverable changes only this issue's
metadata and Markdown. Microsoft Learn sources were opened for this research;
URLs are in the report. No live credentials, tenant, browser session or private
installation data were inspected.

Passed under `umask 077`:

- `timeout 60 python3 scripts/validate-project-view.py` — 13 pages valid.
- `timeout 60 issuectl --root . doctor --json` — no findings.
- `git diff --check` (also checked staged new documents before commit).

Review: source-grounded self-review of the documentation, including the
`.default` versus named-scope distinction, same-UID bypass, shared search calls,
and the already-tracked worker-hook gap. No executable authorization boundary,
session, contract or daemon-state change; independent LLM review and runtime
suites were not required or run. No live token-minimisation experiment was run;
the report explicitly leaves that as future implementation evidence.

The repository's issue skill copy names 0.21.0 while the installed binary is
0.23.0. Read the current bundled skill with `issuectl skill print --json` and
checked update flags through live help instead of changing unrelated skill
files. Doctor passed without migration.

## Decisions for later review

No architecture or security decision was enacted, and no parent answer or
timeout default was needed. Recommendations, not approvals:

- Keep level apps and add a per-connection normal-tool policy; one broad app
  would simplify administration but remove restricted-grant options.
- Start with operation groups, not individual chats/folders or raw call regexes:
  the latter increase filtering complexity without establishing a token boundary.
- Preserve existing selections and require opt-in for new groups rather than
  disabling existing connections on upgrade; the maintainer must choose.
- Cover ordinary worker MCP dispatch with the same policy, and resolve guarded
  worker calls with the existing `very-chubby-mass` issue rather than filing a
  duplicate. Whether those calls must ask or fail closed remains a decision.
