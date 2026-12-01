# Integrations unification: study and design result

## Delivered

[design.md](design.md): an inventory of the thirteen integrations (sign-in,
credentials and refresh, agent reach, levels, guarded calls, status and expiry,
card, agent text, tests) with twelve differences that have no good reason; a
unified model (sign-in method × agent reach, one catalog entry shape, one
lifecycle, one status vocabulary, one credential rule, one guarded-call
policy, one agent-instruction template, one card and dialog family); five UI
surfaces to prototype with their open questions; a ten-step migration plan;
Airtable on the model; and nine decisions for Jari with recommendations. It
starts with a Finnish summary. No product code changed and the issue stays
open.

The IPRally work in progress was read (one commit ahead of main) and treated
as step 0: this design builds on its generalised remote-MCP path and its
`sign_in` field and changes neither.

## Decisions for later review

| What | Alternatives | Why this |
| --- | --- | --- |
| The "kinds" are two axes (four sign-in methods, four reaches), not a flat list of kinds | Five named kinds as the brief's examples suggest | Google and Microsoft each use two reaches; a flat list would need a "mixed" kind that explains nothing |
| File sync is a reach of a service, not an integration kind | "Synced files" as a kind | The supervisor, first pass and quota belong to the service; Google has both a CLI and synced files under one sign-in |
| Status splits into connection sign-in and service reach, with sync nested under a files service | Extend today's single `state` enum; keep per-kind vocabularies | Today's enum answers two questions in one field, and the card derives sign-in need by scanning services |
| Listing never calls a provider; live check is a separate request | Probe everything on every list read; probe nothing automatically | Today's mix is accidental, Microsoft's probe can rotate a token, and Pi MCP connections cannot be probed safely |
| The guarded-call rule names send, delete and share; ordinary edits do not ask | Ask before every write (the Airtable design's first proposal) | It is the existing Microsoft set and matches the recorded decision that a single-record change does not ask |
| A write level that cannot ask is offered honestly as `request_only`, not withheld | Withhold write levels until a relay exists | Atlassian and Trello already ship such a level; withholding would remove a shipped capability |
| Disconnect ends the grant at the provider where it can | Never revoke on a single removal (today) | The revocation calls exist and are used on whole-person removal; the dialog's "not revoked" is then true only by omission |
| One skill, name `personal-data` kept, code hosts added | Rename; a second skill for code hosts | Agents select by the description sentence; a rename is a migration with no behavioural gain now |
| Code-host routes may stay separate while card, status and skill are shared | Fold them into the generic account routes | Their repository lists and helper repair serve cloning and have no equivalent elsewhere |
| Airtable starts read-only; most of its earlier adapter design moves to the remote-relay step | Build the guarded adapter first | Jari's recorded direction (read-only to start, no question for a single-record change) needs no relay for reading |
| Opaque connection `id` with a separate label | Keep `address` + `tenant_id` and widen the pattern per provider | The pattern is edited for every MCP provider and already means three different things |

No parent decision was asked for or received; none was taken by timeout.

## Review and validation

Documentation-only change. Chosen review: source-grounded self-review, each
inventory cell and each stated difference checked against the code it names
(`catalog_linux.go`, `handler_linux.go`, `relay_linux.go`, `pi_mcp_linux.go`,
`pi_oauth_linux.go`, `grant_linux.go`, `level_linux.go`, `skill_linux.go`,
the provider files, `disconnect_linux.go`, `internal/msmcp/areas.go`,
`internal/daemon/microsoft-permission.mjs`, `web/src/components/Integrations.tsx`,
`web/src/app/integrations.ts`, `contracts/v1/integrations.schema.json`,
`internal/cli/agent_integrations_linux.go`, `internal/cli/agent/SKILL.md`,
`internal/AGENTS.md`, ADR 0026) and against the IPRally commit's diff. No
independent model review: the diff changes no session, contract, daemon
state or authorization boundary. Migration steps 4, 6 and 9 need one when
they are built.

Checks run on the final tree:

- `python3 scripts/validate-project-view.py`: passed.
- `issuectl doctor --json`: no broken references or schema violations.
- `git diff --check`: passed.

Not run, and not required for a design-only change: Go or browser tests, any
provider sign-in, a prototype. Test counts in the inventory are `func Test`
counts per file prefix and are approximate. Provider facts about Airtable and
IPRally are taken from those issues' own designs, not re-verified here.

## Handoff

1. Prototype round for the five surfaces in design.md section 3.
2. Migration steps 2 and 3 (remote-MCP providers as data; the agent-instruction
   template) can start beside the prototype once IPRally has landed.
3. Decisions 1, 2, 4 and 5 shape steps 4–7; decision 8 is an authority change
   shared with the IPRally design.
